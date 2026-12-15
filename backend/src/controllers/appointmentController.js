import Appointment from '../models/Appointment.js';
import Availability from '../models/Availability.js';
import Payment from '../models/Payment.js';
import Therapist from '../models/Therapist.js';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { background, sha256, timingSafeEqualHex, DEFAULT_CLINIC_ADDRESS } from '../utils/helpers.js';
import { reserveSlot, releaseExpiredReservations, releaseAppointmentSlot } from '../services/bookingService.js';
import crypto from 'crypto';
import GuestEmailOtp from '../models/GuestEmailOtp.js';
import { assertDeliverableEmailDomain } from '../utils/emailCheck.js';
import { notify, sendAppointmentUpdateEmail, sendSignupOtpEmail, sendStatusEmail } from '../services/notificationService.js';

// Email the patient whenever their appointment status changes.
export function emailStatus(appt, status, note) {
  return background(async () => {
    const patientUser = appt.patientId ? await User.findById(appt.patientId).select('name email').lean() : null;
    const to = appt.guestInfo?.email || patientUser?.email;
    if (!to) return;
    await sendStatusEmail({
      to,
      patientName: appt.guestInfo?.name || patientUser?.name || 'Valued Patient',
      ticketNumber: appt.ticketNumber || String(appt._id),
      startTime: appt.startTime,
      status,
      note,
    });
  });
}

const THERAPIST_VISIBLE = ['confirmed', 'completed', 'no_show', 'cancelled_by_patient', 'cancelled_by_therapist'];
const THERAPIST_FIELDS = 'professionalName profileImage clinicAddress isDemo';

// ── Create ───────────────────────────────────────────────────────────────────
// ── Guest email verification ─────────────────────────────────────────────────
// A guest (no account) must prove the email is real: we send a 6-digit code
// and the booking is only created when that code comes back correct.
export const sendGuestEmailOtp = asyncHandler(async (req, res) => {
  const email = String(req.validated.body.email || '').trim().toLowerCase();
  const name = String(req.validated.body.name || '').trim();
  await assertDeliverableEmailDomain(email);
  const existing = await GuestEmailOtp.findOne({ email }).lean();
  if (existing?.lastSentAt && Date.now() - new Date(existing.lastSentAt).getTime() < 30000) {
    throw new ApiError(429, 'Please wait 30 seconds before requesting another code.');
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  await GuestEmailOtp.findOneAndUpdate(
    { email },
    { $set: { otpHash: sha256(otp), attempts: 0, lastSentAt: new Date(), expiresAt: new Date(Date.now() + 10 * 60 * 1000) } },
    { upsert: true }
  );
  const mail = await sendSignupOtpEmail(email, name || 'there', otp);
  if (!mail.ok) {
    await GuestEmailOtp.deleteOne({ email });
    throw new ApiError(mail.fallback ? 503 : 400,
      mail.fallback
        ? 'Email service is currently unavailable. Please book via WhatsApp or contact the clinic.'
        : 'Could not deliver the code to this email address. Please check the spelling and use a real email.');
  }
  res.json({ success: true, message: `A 6-digit verification code has been sent to ${email}.` });
});

async function verifyGuestEmailOtp(email, otp) {
  const record = await GuestEmailOtp.findOne({ email });
  if (!record || record.expiresAt < new Date()) {
    throw new ApiError(400, 'Your email verification code has expired. Please tap "Send code" to get a new one.');
  }
  if (record.attempts >= 5) {
    throw new ApiError(429, 'Too many wrong codes. Please request a new code and try again.');
  }
  if (!otp || sha256(String(otp).trim()) !== record.otpHash) {
    await GuestEmailOtp.updateOne({ email }, { $inc: { attempts: 1 } });
    throw new ApiError(400, 'The email verification code is incorrect. Please check your inbox and try again.');
  }
  await GuestEmailOtp.deleteOne({ email });
}

export const createAppointment = asyncHandler(async (req, res) => {
  if (!req.user) {
    const guest = req.validated.body.guestInfo || {};
    if (!guest.email) throw new ApiError(400, 'Please enter your email address — your booking updates will be sent there.');
    await verifyGuestEmailOtp(guest.email, req.validated.body.emailOtp);
  }
  const { appointment, accessKey } = await reserveSlot({ patient: req.user, ...req.validated.body });
  await emailStatus(appointment, 'pending_payment');
  // accessKey (guests only) is returned exactly once; the browser keeps it for this booking session.
  res.status(201).json({ success: true, appointment: shape(appointment, 'patient'), accessKey });
});

// ── Lists ────────────────────────────────────────────────────────────────────
export const myAppointments = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();
  const items = await Appointment.find({ patientId: req.user._id })
    .sort({ startTime: -1 })
    .limit(200)
    .populate('therapistId', THERAPIST_FIELDS)
    .lean();

  // ONE query for all payments (the old code ran one query per appointment).
  const payments = await Payment.find({ appointmentId: { $in: items.map((a) => a._id) } })
    .sort({ createdAt: -1 })
    .lean();
  const latest = new Map();
  for (const p of payments) if (!latest.has(String(p.appointmentId))) latest.set(String(p.appointmentId), p);

  const shaped = items.map((a) => {
    const out = shape(a, 'patient');
    const payment = latest.get(String(a._id));
    if (payment) {
      out.payment = {
        ...payment,
        refundReceiptUrl: payment.refundReceiptUrl || a.refundReceiptUrl || null,
        refundStatus: payment.refundStatus || a.refundStatus || null,
        refundAmount: payment.refundAmount ?? a.refundAmount ?? null,
        deductionPercent: payment.deductionPercent ?? a.deductionPercent ?? null,
      };
    } else if (a.refundStatus && a.refundStatus !== 'none') {
      out.payment = {
        amount: a.amount,
        refundStatus: a.refundStatus,
        refundReceiptUrl: a.refundReceiptUrl,
        refundAmount: a.refundAmount,
        deductionPercent: a.deductionPercent,
      };
    }
    if (out.payment?.refundReceiptUrl) out.refundReceiptUrl = out.payment.refundReceiptUrl;
    return out;
  });
  res.json({ success: true, items: shaped });
});

export const therapistAppointments = asyncHandler(async (req, res) => {
  const t = await Therapist.findOne({ userId: req.user._id }).select('_id').lean();
  if (!t) throw new ApiError(404, 'Therapist profile not found.');
  const items = await Appointment.find({ therapistId: t._id, bookingStatus: { $in: THERAPIST_VISIBLE } })
    .sort({ startTime: -1 })
    .limit(500)
    .populate('patientId', 'name')
    .lean();
  res.json({ success: true, items: items.map((a) => shape(a, 'therapist')) });
});

// ── Access control ───────────────────────────────────────────────────────────
// Who may touch an appointment:
//   • the logged-in patient who owns it
//   • a GUEST who holds the secret booking key issued when the booking was created
//   • the assigned therapist, or an admin
// Knowing an appointment id alone is never enough.
async function loadForParticipant(req) {
  const a = await Appointment.findById(req.params.id).select('+accessKeyHash');
  if (!a) throw new ApiError(404, 'Appointment not found.');

  const isOwner = Boolean(req.user && a.patientId && String(a.patientId) === String(req.user._id));
  const isGuestBooking = a.isGuest || !a.patientId;
  const key = req.get('x-booking-key');
  const hasGuestKey = Boolean(isGuestBooking && key && timingSafeEqualHex(sha256(key), a.accessKeyHash));

  let isTherapist = false;
  if (req.user?.role === 'therapist') {
    const t = await Therapist.findOne({ userId: req.user._id }).select('_id').lean();
    isTherapist = Boolean(t) && String(t._id) === String(a.therapistId);
  }
  const isAdmin = req.user?.role === 'admin';

  if (!isOwner && !hasGuestKey && !isTherapist && !isAdmin) {
    throw new ApiError(404, 'Appointment not found.'); // same answer as "does not exist"
  }
  return { a, isPatient: isOwner || hasGuestKey, isTherapist, isAdmin };
}

export const getAppointment = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();
  const { a, isPatient, isTherapist, isAdmin } = await loadForParticipant(req);
  const [, payment] = await Promise.all([
    a.populate('therapistId', THERAPIST_FIELDS),
    isPatient || isAdmin ? Payment.findOne({ appointmentId: a._id }).sort({ createdAt: -1 }).lean() : null,
  ]);
  const showSession = (isPatient || isTherapist) && ['confirmed', 'completed'].includes(a.bookingStatus);
  res.json({ success: true, appointment: shape(a, isTherapist ? 'therapist' : 'patient', showSession), payment });
});

// ── Therapist actions ────────────────────────────────────────────────────────
export const therapistUpdateStatus = asyncHandler(async (req, res) => {
  const { a, isTherapist } = await loadForParticipant(req);
  if (!isTherapist) throw new ApiError(403, 'Only the assigned therapist can do this.');
  if (a.bookingStatus !== 'confirmed') throw new ApiError(400, 'Only confirmed appointments can be updated.');
  const { status } = req.validated.body;
  let updated;

  if (status === 'cancelled_by_therapist') {
    if (a.startTime <= new Date()) throw new ApiError(400, 'This session has already started.');
    updated = await Appointment.findOneAndUpdate(
      { _id: a._id, bookingStatus: 'confirmed' },
      { $set: { bookingStatus: status, cancelledAt: new Date(), refundStatus: 'requested', refundAmount: a.amount, deductionPercent: 0 } },
      { new: true }
    );
    if (!updated) throw new ApiError(409, 'This appointment was just updated. Please refresh.');
    await Promise.all([
      releaseAppointmentSlot(updated, 'blocked'),
      Payment.updateOne(
        { appointmentId: a._id, paymentStatus: 'successful' },
        { $set: { refundStatus: 'requested', refundAmount: a.amount, deductionPercent: 0 } }
      ),
    ]);
    if (a.patientId) {
      await background(() => notify(a.patientId, 'cancellation', 'Your therapist had to cancel an appointment. A 100% refund request has been opened.'));
    }
  } else {
    if (a.startTime > new Date()) throw new ApiError(400, 'You can mark a session only after it has started.');
    updated = await Appointment.findOneAndUpdate({ _id: a._id, bookingStatus: 'confirmed' }, { $set: { bookingStatus: status } }, { new: true });
    if (!updated) throw new ApiError(409, 'This appointment was just updated. Please refresh.');
  }
  await emailStatus(updated, status);
  res.json({ success: true, appointment: shape(updated, 'therapist') });
});

export const setSessionDetails = asyncHandler(async (req, res) => {
  const { a, isTherapist, isAdmin } = await loadForParticipant(req);
  if (!isTherapist && !isAdmin) throw new ApiError(403, 'Only the assigned therapist or admin can do this.');
  if (a.bookingStatus !== 'confirmed') throw new ApiError(400, 'Session details can be added to confirmed appointments only.');
  const { meetingLink, instructions } = req.validated.body;
  a.sessionDetails = {
    ...(a.toObject().sessionDetails || {}),
    meetingLink: meetingLink || undefined,
    instructions: instructions || a.sessionDetails?.instructions,
  };
  await a.save();
  if (a.patientId) await background(() => notify(a.patientId, 'session_details', 'Session details were added to your appointment.'));
  await background(async () => {
    const patientUser = a.patientId ? await User.findById(a.patientId).select('name email').lean() : null;
    const to = a.guestInfo?.email || patientUser?.email;
    if (to) {
      await sendAppointmentUpdateEmail({
        to,
        patientName: a.guestInfo?.name || patientUser?.name || 'Valued Patient',
        ticketNumber: a.ticketNumber || String(a._id),
        sessionType: a.sessionType,
        startTime: a.startTime,
        meetingLink: a.sessionDetails?.meetingLink,
        status: a.bookingStatus,
        note: a.sessionDetails?.instructions,
      });
    }
  });
  res.json({ success: true, appointment: shape(a, isAdmin ? 'admin' : 'therapist', true) });
});

// ── Patient cancel ───────────────────────────────────────────────────────────
export const cancelByPatient = asyncHandler(async (req, res) => {
  const { a, isPatient } = await loadForParticipant(req);
  if (!isPatient) throw new ApiError(403, 'You can only cancel your own appointments.');

  // Not paid yet: just free the slot.
  if (a.bookingStatus === 'pending_payment') {
    const r = await Appointment.updateOne(
      { _id: a._id, bookingStatus: 'pending_payment' },
      { $set: { bookingStatus: 'cancelled_by_patient', paymentStatus: 'failed', cancelledAt: new Date() }, $unset: { slotLock: 1, reservationExpiresAt: 1 } }
    );
    if (!r.modifiedCount) throw new ApiError(409, 'This appointment was just updated. Please refresh.');
    await Promise.all([
      Availability.updateOne({ _id: a.availabilityReference, availabilityStatus: 'reserved' }, { $set: { availabilityStatus: 'available' } }),
      Payment.updateMany({ appointmentId: a._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'cancelled' } }),
    ]);
    a.bookingStatus = 'cancelled_by_patient';
    a.paymentStatus = 'failed';
    await emailStatus(a, 'cancelled_by_patient');
    return res.json({ success: true, appointment: shape(a, 'patient') });
  }

  if (a.bookingStatus !== 'confirmed') throw new ApiError(400, 'This appointment cannot be cancelled.');
  if (a.startTime <= new Date()) throw new ApiError(400, 'This session has already started and can no longer be cancelled.');

  // Clinic policy from Settings (default: 10% if 24h+, 30% if 12-24h, 50% under 12h)
  const settings = await Setting.findOne().select('cancel24hDeductionPercent cancel12to24hDeductionPercent cancelUnder12hDeductionPercent').lean();
  const d24 = settings?.cancel24hDeductionPercent ?? 10;
  const d12 = settings?.cancel12to24hDeductionPercent ?? 30;
  const dUnder = settings?.cancelUnder12hDeductionPercent ?? 50;

  const hoursLeft = (a.startTime - new Date()) / 3600000;
  const deductionPercent = hoursLeft >= 24 ? d24 : hoursLeft >= 12 ? d12 : dUnder;
  const refundPercent = 100 - deductionPercent;
  const refundAmount = Math.round((a.amount * refundPercent) / 100);

  // Atomic claim → a double-click can never create two refund requests.
  const updated = await Appointment.findOneAndUpdate(
    { _id: a._id, bookingStatus: 'confirmed' },
    { $set: { bookingStatus: 'cancelled_by_patient', cancelledAt: new Date(), refundStatus: 'requested', refundAmount, deductionPercent } },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'This appointment was just updated. Please refresh.');

  await Promise.all([
    releaseAppointmentSlot(updated),
    Payment.updateOne(
      { appointmentId: a._id, paymentStatus: 'successful' },
      { $set: { refundStatus: 'requested', refundAmount, deductionPercent } }
    ),
  ]);

  res.json({
    success: true,
    deductionPercent,
    refundAmount,
    message: `Appointment cancelled. As per clinic policy, ${deductionPercent}% administrative fee has been deducted and ${refundPercent}% (Rs ${refundAmount}) refund request has been submitted.`,
    appointment: shape(updated, 'patient'),
  });
});

// ── Public status lookup (rate-limited, NO personal data) ────────────────────
const TICKET_RE = /^[A-Za-z0-9-]{6,40}$/;

export const trackAppointment = asyncHandler(async (req, res) => {
  const id = String(req.params.identifier || '').trim();
  // Second verification factor: last digits of the phone used at booking,
  // or the patient name entered at booking. Prevents guessing ticket numbers.
  const verify = String(req.query.verify || '').trim().slice(0, 60);
  if (!TICKET_RE.test(id)) throw new ApiError(404, 'No appointment found with this Reference ID.');
  if (!verify) {
    throw new ApiError(400, 'For your privacy, also enter the last 4 digits of your mobile number (or your name as entered at booking).');
  }

  // Exact match only (the old code built a RegExp from user input: data leak + ReDoS).
  const a = await Appointment.findOne({ ticketNumber: id.toUpperCase() })
    .select('ticketNumber bookingStatus paymentStatus sessionType startTime endTime therapistId guestInfo patientId')
    .populate('therapistId', 'professionalName')
    .populate('patientId', 'name phone')
    .lean();
  if (!a) throw new ApiError(404, 'No appointment found with this Reference ID.');

  const digits = verify.replace(/\D/g, '');
  const phones = [a.guestInfo?.phone, a.guestInfo?.whatsappNumber, a.patientId?.phone]
    .filter(Boolean).map((x) => String(x).replace(/\D/g, ''));
  const names = [a.guestInfo?.name, a.patientId?.name].filter(Boolean)
    .map((x) => String(x).trim().toLowerCase());
  const phoneOk = digits.length >= 4 && phones.some((ph) => ph.endsWith(digits.slice(-4)));
  const nameOk = verify.length >= 3 && names.some((n) => n === verify.toLowerCase());
  if (!phoneOk && !nameOk) {
    throw new ApiError(404, 'No appointment found with this Reference ID and verification detail. Please check both and try again.');
  }

  res.json({
    success: true,
    appointment: {
      ticketNumber: a.ticketNumber,
      bookingStatus: a.bookingStatus,
      paymentStatus: a.paymentStatus,
      sessionType: a.sessionType,
      startTime: a.startTime,
      endTime: a.endTime,
      therapist: a.therapistId?.professionalName ? { professionalName: a.therapistId.professionalName } : undefined,
    },
  });
});

// ── Response shaping ─────────────────────────────────────────────────────────
function shape(a, viewer, showSession = false) {
  const o = typeof a.toObject === 'function' ? a.toObject() : { ...a };
  delete o.slotLock;
  delete o.accessKeyHash;
  delete o.__v;

  if (!showSession && !['confirmed', 'completed'].includes(o.bookingStatus)) {
    delete o.sessionDetails;
  } else {
    o.sessionDetails = o.sessionDetails || {};
    if (o.sessionType === 'online') {
      o.sessionDetails.instructions = o.sessionDetails.instructions || 'Join the online video session 5 minutes prior in a quiet room with good lighting and stable internet.';
    } else if (o.sessionType === 'clinic' && !o.sessionDetails.clinicAddress) {
      o.sessionDetails.clinicAddress = o.therapistId?.clinicAddress || DEFAULT_CLINIC_ADDRESS;
      o.sessionDetails.instructions = o.sessionDetails.instructions || 'Please arrive 10 minutes before your slot. Late arrivals beyond 15 minutes may have their session shortened or rescheduled.';
    }
  }
  if (o.therapistId?.professionalName) o.therapist = o.therapistId;
  if (o.isGuest && o.guestInfo) {
    o.patient = { name: o.guestInfo.name, email: o.guestInfo.email, phone: o.guestInfo.phone };
  } else if (o.patientId?.name) {
    o.patient = o.patientId;
  }
  return o;
}

// ── Patient reschedule (own booking only, same consultant) ───────────────────
export const rescheduleByPatient = asyncHandler(async (req, res) => {
  const { a, isPatient } = await loadForParticipant(req);
  if (!isPatient) throw new ApiError(403, 'You can only reschedule your own appointments.');
  if (!['pending_payment', 'pending_review', 'confirmed'].includes(a.bookingStatus)) {
    throw new ApiError(400, 'This appointment can no longer be rescheduled.');
  }
  if (a.startTime <= new Date()) throw new ApiError(400, 'This session has already started.');
  const { availabilityId } = req.validated.body;
  if (String(availabilityId) === String(a.availabilityReference)) {
    throw new ApiError(400, 'That is already your current time slot.');
  }
  const newSlot = await Availability.findOneAndUpdate(
    {
      _id: availabilityId, therapistId: a.therapistId,
      availabilityStatus: 'available', startTime: { $gt: new Date() },
    },
    { $set: { availabilityStatus: a.bookingStatus === 'confirmed' ? 'booked' : 'reserved' } },
    { new: true },
  );
  if (!newSlot) throw new ApiError(409, 'That time slot is no longer available. Please choose another.');
  const oldSlotId = a.availabilityReference;
  a.availabilityReference = newSlot._id;
  a.startTime = newSlot.startTime;
  a.endTime = newSlot.endTime;
  a.slotLock = newSlot._id;
  await a.save();
  if (oldSlotId && String(oldSlotId) !== String(newSlot._id)) {
    await Availability.updateOne({ _id: oldSlotId }, { $set: { availabilityStatus: 'available' } });
  }
  if (a.patientId) {
    await background(() => notify(a.patientId, 'appointment_update', 'Your appointment has been rescheduled.'));
  }
  await background(async () => {
    const patientUser = a.patientId ? await User.findById(a.patientId).select('name email').lean() : null;
    const to = a.guestInfo?.email || patientUser?.email;
    if (to) {
      await sendAppointmentUpdateEmail({
        to, patientName: a.guestInfo?.name || patientUser?.name || 'Valued Patient',
        ticketNumber: a.ticketNumber || String(a._id), sessionType: a.sessionType,
        startTime: a.startTime, meetingLink: a.sessionDetails?.meetingLink,
        status: a.bookingStatus, note: 'Your appointment time has been rescheduled as requested.',
      });
    }
  });
  res.json({ success: true, appointment: shape(a, 'patient', true), message: 'Appointment rescheduled successfully.' });
});
