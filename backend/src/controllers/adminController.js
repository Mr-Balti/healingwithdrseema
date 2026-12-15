import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import Therapist from '../models/Therapist.js';
import Appointment from '../models/Appointment.js';
import Payment from '../models/Payment.js';
import Availability from '../models/Availability.js';
import AuditLog from '../models/AuditLog.js';
import SupportRequest from '../models/SupportRequest.js';
import Setting from '../models/Setting.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, paginate, background, isLocalUploadUrl, DEFAULT_CLINIC_ADDRESS } from '../utils/helpers.js';
import { newTicketNumber, releaseAppointmentSlot } from '../services/bookingService.js';
import { refundPayment } from '../services/paymentService.js';
import { notify, sendBookingConfirmationEmail, sendAppointmentUpdateEmail } from '../services/notificationService.js';
import { emailStatus as emailPatientStatus } from './appointmentController.js';

const CONFIRMABLE = ['pending_payment', 'pending_review'];
const ADMIN_TRANSITIONS = {
  pending_payment: ['cancelled_by_therapist', 'expired'],
  pending_review: ['cancelled_by_therapist', 'expired'],
  confirmed: ['completed', 'no_show', 'cancelled_by_therapist'],
};

const audit = (req, action, targetType, targetId, metadata) =>
  AuditLog.create({
    actorId: req.user._id,
    actorRole: req.user.role,
    action,
    targetType,
    targetId: String(targetId),
    metadata,
    ipAddress: req.ip,
  }).catch((e) => console.error('[audit]', e.message));

async function page(Model, filter, req, populate, sort = { createdAt: -1 }) {
  const { page: p, limit, skip } = paginate(req.query);
  let q = Model.find(filter).sort(sort).skip(skip).limit(limit).lean();
  if (populate) q = q.populate(populate);
  const [items, total] = await Promise.all([q, Model.countDocuments(filter)]);
  return { success: true, items, total, page: p, limit };
}

async function resolvePatientContact(appt) {
  const user = appt.patientId
    ? await User.findById(appt.patientId).select('name email phone').lean()
    : null;
  const email = (appt.guestInfo?.email || user?.email || '').trim();
  const name = (appt.guestInfo?.name || user?.name || 'Valued Patient').trim();
  return { email, name };
}

async function resolveTargetTherapist(therapistId) {
  if (therapistId) {
    const t = await Therapist.findById(therapistId);
    if (!t) throw new ApiError(404, 'Consultant not found.');
    return t;
  }
  const primary = (await Therapist.findOne({ verificationStatus: 'approved' }).sort({ createdAt: 1 }))
    || (await Therapist.findOne().sort({ createdAt: 1 }));
  if (!primary) throw new ApiError(404, 'No consultant profile found.');
  return primary;
}

// ── Dashboard ────────────────────────────────────────────────────────────────
export const stats = asyncHandler(async (_req, res) => {
  const [users, therapists, appointments, revenue, refundsPending, openSlots] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Therapist.aggregate([{ $group: { _id: '$verificationStatus', count: { $sum: 1 } } }]),
    Appointment.aggregate([{ $group: { _id: '$bookingStatus', count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: { paymentStatus: 'successful' } },
      { $group: { _id: { isMock: '$isMock', currency: '$currency' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Payment.countDocuments({ refundStatus: 'requested' }),
    Availability.countDocuments({ availabilityStatus: 'available', startTime: { $gt: new Date() } }),
  ]);
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const [settings, primary, supportOpen, todayCount] = await Promise.all([
    Setting.findOne().select('+smtpPass +brevoApiKey').lean(),
    Therapist.findOne({ verificationStatus: 'approved' }).sort({ createdAt: 1 }).lean(),
    SupportRequest.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
    Appointment.countDocuments({
      startTime: { $gte: new Date(new Date().setHours(0, 0, 0, 0)), $lt: new Date(new Date().setHours(23, 59, 59, 999)) },
      bookingStatus: { $in: ['confirmed', 'pending_review'] },
    }),
  ]);
  const warnings = [];
  if (!primary) warnings.push('No approved consultant profile — patients cannot book.');
  if (settings?.onlineEnabled === false && settings?.clinicEnabled === false) warnings.push('Both Online and In-Clinic modes are OFF in Settings — booking is closed.');
  if (!(settings?.onlineFee > 0) && !(primary?.onlineFee > 0)) warnings.push('Online fee is 0 — Online booking shows as Unavailable.');
  if (!(settings?.clinicFee > 0) && !(primary?.clinicFee > 0)) warnings.push('Clinic fee is 0 — In-Clinic booking shows as Unavailable.');
  const addr = primary?.clinicAddress || settings?.clinicAddress || '';
  if (!addr || /xyz/i.test(addr)) warnings.push('Clinic address looks like placeholder text — fix it in Settings.');
  if (openSlots === 0) warnings.push('No open future slots — generate slots in Schedule & Slots.');
  if (!settings?.easypaisaNumber && !settings?.jazzcashNumber && !settings?.raastIban) warnings.push('No payment account configured in Settings.');
  if (!settings?.adminWhatsapp) warnings.push('Admin WhatsApp number is not set in Settings.');
  if (!settings?.brevoApiKey && (!settings?.smtpHost || !settings?.smtpUser || !settings?.smtpPass)) warnings.push('Email is not configured — signup codes, guest booking codes and patient status emails cannot be sent. Add a Brevo API key in Clinic Settings → Email (Railway blocks Gmail SMTP).');

  // ── Revenue report (real payments only; test/mock excluded) ──
  const now = new Date();
  const pktDayStart = (offsetDays = 0) => {
    const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(now);
    const d = new Date(`${ymd}T00:00:00+05:00`);
    d.setUTCDate(d.getUTCDate() - offsetDays);
    return d;
  };
  const paidSince = async (since) => {
    const [row] = await Payment.aggregate([
      { $match: { paymentStatus: 'successful', isMock: { $ne: true }, createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    return { total: row?.total || 0, count: row?.count || 0 };
  };
  const [revToday, revWeek, revMonth, revAll, refundedRow, pendingRow, byMethod, dailyRows] = await Promise.all([
    paidSince(pktDayStart(0)),
    paidSince(pktDayStart(6)),
    paidSince(pktDayStart(29)),
    paidSince(new Date(0)),
    Payment.aggregate([
      { $match: { refundStatus: 'refunded', isMock: { $ne: true } } },
      { $group: { _id: null, total: { $sum: '$refundAmount' }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { paymentStatus: 'pending', needsReview: true, isMock: { $ne: true } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { paymentStatus: 'successful', isMock: { $ne: true } } },
      { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
    Payment.aggregate([
      { $match: { paymentStatus: 'successful', isMock: { $ne: true }, createdAt: { $gte: pktDayStart(13) } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Karachi' } },
        total: { $sum: '$amount' }, count: { $sum: 1 },
      } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const refundsTotal = refundedRow[0]?.total || 0;
  const dailyMap = Object.fromEntries(dailyRows.map((r) => [r._id, r]));
  const revenueReport = {
    today: revToday, last7Days: revWeek, last30Days: revMonth, allTime: revAll,
    refundsTotal, refundsCount: refundedRow[0]?.count || 0,
    netAllTime: revAll.total - refundsTotal,
    pendingReview: { total: pendingRow[0]?.total || 0, count: pendingRow[0]?.count || 0 },
    byMethod: byMethod.map((r) => ({ method: r._id || 'unknown', total: r.total, count: r.count })),
    daily: Array.from({ length: 14 }, (_, i) => {
      const d = pktDayStart(13 - i);
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(d);
      return { date: key, total: dailyMap[key]?.total || 0, count: dailyMap[key]?.count || 0 };
    }),
  };
  res.json({
    success: true,
    users: toMap(users),
    therapists: toMap(therapists),
    appointments: toMap(appointments),
    revenue: revenue.map((r) => ({ isMock: r._id.isMock, currency: r._id.currency, total: r.total, count: r.count })),
    refundsPending,
    openSlots,
    supportOpen,
    todayCount,
    warnings,
    revenueReport,
  });
});

// ── Users ────────────────────────────────────────────────────────────────────
export const listUsers = asyncHandler(async (req, res) => {
  const f = {};
  if (['patient', 'therapist', 'admin'].includes(req.query.role)) f.role = req.query.role;
  if (typeof req.query.q === 'string' && req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.slice(0, 60)), 'i');
    f.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  res.json(await page(User, f, req));
});

export const setUserStatus = asyncHandler(async (req, res) => {
  const { status } = req.validated.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (user.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be changed here.');
  user.accountStatus = status;
  if (status === 'suspended') user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await audit(req, `user.${status}`, 'User', user._id, { email: user.email });
  res.json({ success: true, user: user.toSafe() });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (String(user._id) === String(req.user._id) && req.validated.body.accountStatus === 'suspended') {
    throw new ApiError(400, 'You cannot suspend your own account.');
  }
  if (String(user._id) === String(req.user._id) && req.validated.body.role && req.validated.body.role !== 'admin') {
    throw new ApiError(400, 'You cannot remove your own admin role.');
  }
  Object.assign(user, req.validated.body);
  if (req.validated.body.accountStatus === 'suspended') {
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  await user.save();
  await audit(req, 'user.update', 'User', user._id, { fields: Object.keys(req.validated.body) });
  res.json({ success: true, user: user.toSafe() });
});

// ── Therapists ───────────────────────────────────────────────────────────────
export const listTherapists = asyncHandler(async (req, res) => {
  const f = {};
  if (['pending', 'approved', 'rejected', 'suspended'].includes(req.query.status)) f.verificationStatus = req.query.status;
  res.json(await page(Therapist, f, req, { path: 'userId', select: 'name email accountStatus' }));
});

export const setVerification = asyncHandler(async (req, res) => {
  const { status, note } = req.validated.body;
  const t = await Therapist.findById(req.params.id);
  if (!t) throw new ApiError(404, 'Therapist not found.');
  t.verificationStatus = status;
  t.verifiedAt = status === 'approved' ? new Date() : undefined;
  await t.save();
  await audit(req, `therapist.${status}`, 'Therapist', t._id, { note });
  await background(() => notify(t.userId, 'verification', `Your profile review status is now: ${status}.`));
  res.json({ success: true, therapist: t });
});

export const updateTherapist = asyncHandler(async (req, res) => {
  const t = await Therapist.findById(req.params.id);
  if (!t) throw new ApiError(404, 'Therapist not found.');
  const patch = req.validated.body;
  Object.assign(t, patch);
  if (patch.verificationStatus === 'approved' && !t.verifiedAt) {
    t.verifiedAt = new Date();
  }
  await t.save();
  await audit(req, 'therapist.update', 'Therapist', t._id, { fields: Object.keys(patch) });
  res.json({ success: true, therapist: t });
});

export const createTherapist = asyncHandler(async (req, res) => {
  const data = req.validated.body;
  if (await User.exists({ email: data.email })) {
    throw new ApiError(409, 'A user with this email already exists.');
  }
  const user = await User.create({
    name: data.name,
    email: data.email,
    phone: data.phone,
    passwordHash: await bcrypt.hash(data.password, 12),
    role: 'therapist',
    emailVerified: true,
    accountStatus: 'active',
  });
  const settings = await Setting.findOne().select('clinicAddress').lean();
  const therapist = await Therapist.create({
    userId: user._id,
    professionalName: data.professionalName,
    bio: data.bio,
    experienceYears: data.experienceYears,
    specializations: data.specializations,
    languages: data.languages,
    onlineFee: data.onlineFee,
    clinicFee: data.clinicFee,
    clinicAddress: data.clinicAddress || settings?.clinicAddress || DEFAULT_CLINIC_ADDRESS,
    verificationStatus: 'approved',
    verifiedAt: new Date(),
  });
  await audit(req, 'therapist.create', 'Therapist', therapist._id, { email: user.email });
  res.status(201).json({ success: true, therapist });
});

// ── Schedule & Availability Management (Full Admin Authority) ────────────────
function parsePktDateTime(dateStr, timeStr) {
  return new Date(`${dateStr}T${timeStr}:00+05:00`);
}

function listDatesInRange(startDateStr, endDateStr, daysOfWeek) {
  const out = [];
  const start = new Date(`${startDateStr}T00:00:00+05:00`);
  const end = new Date(`${endDateStr}T00:00:00+05:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    throw new ApiError(400, 'End date must be on or after start date.');
  }
  const dayDiff = Math.round((end - start) / 86400000);
  if (dayDiff > 90) throw new ApiError(400, 'Please generate slots for at most 90 days at a time.');

  const allowed = daysOfWeek && daysOfWeek.length ? new Set(daysOfWeek) : null;
  for (let i = 0; i <= dayDiff; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    // Get weekday & YYYY-MM-DD in Asia/Karachi
    const pktStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(d);
    const weekday = new Date(`${pktStr}T12:00:00+05:00`).getUTCDay(); // safe midday PKT weekday (0=Sun..6=Sat)
    if (!allowed || allowed.has(weekday)) {
      out.push(pktStr);
    }
  }
  return out;
}

export const listAvailability = asyncHandler(async (req, res) => {
  const therapist = await resolveTargetTherapist(req.query.therapistId);
  const f = { therapistId: therapist._id };

  if (req.query.status && ['available', 'reserved', 'booked', 'blocked'].includes(req.query.status)) {
    f.availabilityStatus = req.query.status;
  }
  if (req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) {
    const dayStart = new Date(`${req.query.date}T00:00:00+05:00`);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    f.startTime = { $gte: dayStart, $lt: dayEnd };
  } else if (req.query.includePast !== 'true') {
    f.endTime = { $gt: new Date(Date.now() - 2 * 3600 * 1000) };
  }

  const slots = await Availability.find(f).sort({ startTime: 1 }).limit(600).lean();
  res.json({ success: true, therapistId: therapist._id, slots });
});

export const generateAvailability = asyncHandler(async (req, res) => {
  const {
    therapistId, mode, startDate, endDate, daysOfWeek, specificDates,
    scheduleType, startTimeStr, endTimeStr, slotMinutes, breakMinutes, customTimes,
    sessionType, availabilityStatus,
  } = req.validated.body;

  const therapist = await resolveTargetTherapist(therapistId);

  let dates = [];
  if (mode === 'dates') {
    dates = [...new Set(specificDates || [])].sort();
  } else {
    if (!startDate || !endDate) throw new ApiError(400, 'Please choose a start and end date.');
    dates = listDatesInRange(startDate, endDate, daysOfWeek);
  }
  if (!dates.length) throw new ApiError(400, 'No dates matched your selected days of week.');

  const now = new Date();
  const candidates = [];

  for (const d of dates) {
    if (scheduleType === 'custom') {
      const times = [...new Set(customTimes || [])].sort();
      if (!times.length) throw new ApiError(400, 'Please add at least one time slot.');
      for (const t of times) {
        const s = parsePktDateTime(d, t);
        const e = new Date(s.getTime() + slotMinutes * 60000);
        if (e > now) {
          candidates.push({
            therapistId: therapist._id,
            startTime: s,
            endTime: e,
            sessionType,
            availabilityStatus,
          });
        }
      }
    } else {
      const rangeStart = parsePktDateTime(d, startTimeStr);
      const rangeEnd = parsePktDateTime(d, endTimeStr);
      if (rangeEnd <= rangeStart) throw new ApiError(400, 'End time must be after start time.');
      const stepMs = (slotMinutes + breakMinutes) * 60000;
      const durMs = slotMinutes * 60000;
      for (let t = rangeStart.getTime(); t + durMs <= rangeEnd.getTime(); t += stepMs) {
        const s = new Date(t);
        const e = new Date(t + durMs);
        if (e > now) {
          candidates.push({
            therapistId: therapist._id,
            startTime: s,
            endTime: e,
            sessionType,
            availabilityStatus,
          });
        }
      }
    }
  }

  if (!candidates.length) {
    throw new ApiError(400, 'No future time slots fall within the selected dates and times.');
  }
  if (candidates.length > 500) {
    throw new ApiError(400, 'Too many slots in one batch (max 500). Please narrow your date range.');
  }

  const minTime = candidates.reduce((m, c) => (c.startTime < m ? c.startTime : m), candidates[0].startTime);
  const maxTime = candidates.reduce((m, c) => (c.endTime > m ? c.endTime : m), candidates[0].endTime);
  const existing = await Availability.find({
    therapistId: therapist._id,
    startTime: { $lt: maxTime },
    endTime: { $gt: minTime },
  }).select('startTime endTime').lean();

  const toInsert = candidates.filter((c) =>
    !existing.some((ex) => ex.startTime < c.endTime && ex.endTime > c.startTime)
  );

  let createdCount = 0;
  if (toInsert.length) {
    const inserted = await Availability.insertMany(toInsert, { ordered: false }).catch((e) => {
      if (e.insertedDocs) return e.insertedDocs;
      throw e;
    });
    createdCount = inserted.length;
  }

  await audit(req, 'availability.generate', 'Therapist', therapist._id, {
    createdCount,
    skippedCount: candidates.length - createdCount,
    sessionType,
  });

  res.status(201).json({
    success: true,
    createdCount,
    skippedCount: candidates.length - createdCount,
    message: `Created ${createdCount} slot${createdCount === 1 ? '' : 's'}${candidates.length - createdCount > 0 ? ` (${candidates.length - createdCount} overlapping/existing skipped)` : ''}.`,
  });
});

export const updateAvailabilitySlot = asyncHandler(async (req, res) => {
  const slot = await Availability.findById(req.params.id);
  if (!slot) throw new ApiError(404, 'Slot not found.');
  if (['reserved', 'booked'].includes(slot.availabilityStatus) && req.validated.body.availabilityStatus) {
    throw new ApiError(409, 'This slot is currently reserved or booked and cannot be changed directly.');
  }
  Object.assign(slot, req.validated.body);
  await slot.save();
  res.json({ success: true, slot });
});

export const bulkUpdateAvailability = asyncHandler(async (req, res) => {
  const { therapistId, slotIds, date, action, sessionType } = req.validated.body;
  const therapist = await resolveTargetTherapist(therapistId);

  const filter = {
    therapistId: therapist._id,
    availabilityStatus: { $in: ['available', 'blocked'] },
  };
  if (slotIds?.length) {
    filter._id = { $in: slotIds };
  } else if (date) {
    const dayStart = new Date(`${date}T00:00:00+05:00`);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    filter.startTime = { $gte: dayStart, $lt: dayEnd };
  }

  let modified = 0;
  if (action === 'delete') {
    const r = await Availability.deleteMany(filter);
    modified = r.deletedCount || 0;
  } else if (action === 'block') {
    const r = await Availability.updateMany(filter, { $set: { availabilityStatus: 'blocked' } });
    modified = r.modifiedCount || 0;
  } else if (action === 'unblock') {
    const r = await Availability.updateMany(filter, { $set: { availabilityStatus: 'available' } });
    modified = r.modifiedCount || 0;
  } else if (action === 'set_mode') {
    if (!sessionType) throw new ApiError(400, 'Please choose a session mode.');
    const r = await Availability.updateMany(filter, { $set: { sessionType } });
    modified = r.modifiedCount || 0;
  }

  await audit(req, `availability.bulk_${action}`, 'Therapist', therapist._id, { date, modified });
  res.json({ success: true, modified, message: `Updated ${modified} slot${modified === 1 ? '' : 's'}.` });
});

export const deleteAvailabilitySlot = asyncHandler(async (req, res) => {
  const r = await Availability.deleteOne({
    _id: req.params.id,
    availabilityStatus: { $in: ['available', 'blocked'] },
  });
  if (!r.deletedCount) throw new ApiError(404, 'Slot not found, or it is already reserved or booked.');
  res.json({ success: true });
});

// ── Shared appointment helpers ───────────────────────────────────────────────
function buildSessionDetails(appt, therapist, settings, patch = {}) {
  const sd = { ...(appt.toObject().sessionDetails || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === '' || v === undefined) delete sd[k];
    else sd[k] = v;
  }
  const consultantName = therapist?.professionalName || settings?.consultantName || 'Dr. Seema Ahmed';
  if (appt.sessionType === 'online') {
    sd.instructions ||= `Your online video session with ${consultantName} is confirmed. Join 5 minutes early in a quiet room with good lighting and stable internet.`;
  } else {
    sd.clinicAddress ||= therapist?.clinicAddress || settings?.clinicAddress || DEFAULT_CLINIC_ADDRESS;
    sd.instructions ||= 'Please arrive 10 minutes before your slot. Late arrivals beyond 15 minutes may have their session shortened or rescheduled.';
  }
  return sd;
}

/** Confirms a booking exactly once (atomic), books the slot, settles payment, and sends confirmation email. */
async function confirmAppointment(apptId, sessionPatch = {}, approvedPaymentId) {
  const appt = await Appointment.findById(apptId);
  if (!appt) throw new ApiError(404, 'Appointment not found.');

  const [therapist, settings] = await Promise.all([
    Therapist.findById(appt.therapistId).select('clinicAddress userId professionalName').lean(),
    Setting.findOne().select('clinicAddress consultantName').lean(),
  ]);

  if (appt.bookingStatus === 'confirmed') {
    let emailStatus = { sent: false, skipped: true };
    if (Object.keys(sessionPatch).length) {
      appt.sessionDetails = buildSessionDetails(appt, therapist, settings, sessionPatch);
      await appt.save();
      const { email, name } = await resolvePatientContact(appt);
      if (email) {
        const resMail = await sendBookingConfirmationEmail({
          to: email,
          patientName: name,
          ticketNumber: appt.ticketNumber,
          sessionType: appt.sessionType,
          startTime: appt.startTime,
          endTime: appt.endTime,
          amount: appt.amount,
          currency: appt.currency,
          meetingLink: appt.sessionDetails?.meetingLink,
          clinicAddress: appt.sessionDetails?.clinicAddress,
          consultantName: therapist?.professionalName || settings?.consultantName,
          instructions: appt.sessionDetails?.instructions,
        });
        emailStatus = { sent: resMail.ok, error: resMail.error || null };
      }
    }
    return { appt, changed: false, emailStatus };
  }

  if (!CONFIRMABLE.includes(appt.bookingStatus)) {
    throw new ApiError(409, 'This booking can no longer be confirmed (it was cancelled or expired).');
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appt._id, bookingStatus: { $in: CONFIRMABLE } },
    {
      $set: {
        bookingStatus: 'confirmed',
        paymentStatus: 'paid',
        sessionDetails: buildSessionDetails(appt, therapist, settings, sessionPatch),
        ticketNumber: appt.ticketNumber || (await newTicketNumber()),
      },
      $unset: { reservationExpiresAt: 1 },
    },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'This booking was just updated. Please refresh.');

  const now = new Date();
  await Promise.all([
    Availability.updateOne({ _id: updated.availabilityReference }, { $set: { availabilityStatus: 'booked' } }),
    approvedPaymentId
      ? Payment.updateOne(
          { _id: approvedPaymentId },
          { $set: { paymentStatus: 'successful', needsReview: false, verifiedAt: now } }
        ).then(() => Payment.updateOne(
          { _id: approvedPaymentId, receiptNumber: { $exists: false } },
          { $set: { receiptNumber: `INV-${updated.ticketNumber || String(updated._id).slice(-6).toUpperCase()}` } },
        ))
      : Payment.updateMany(
          { appointmentId: updated._id, paymentStatus: 'pending' },
          { $set: { paymentStatus: 'successful', needsReview: false, verifiedAt: now } }
        ),
  ]);
  await Payment.updateMany(
    { appointmentId: updated._id, paymentStatus: 'pending', ...(approvedPaymentId ? { _id: { $ne: approvedPaymentId } } : {}) },
    { $set: { paymentStatus: 'cancelled', needsReview: false } }
  );

  // Send confirmation email and await delivery so serverless hosts finish sending and admin sees real status
  let emailStatus = { sent: false, error: 'No patient email found on booking.' };
  const { email, name } = await resolvePatientContact(updated);
  if (email) {
    const resMail = await sendBookingConfirmationEmail({
      to: email,
      patientName: name,
      ticketNumber: updated.ticketNumber,
      sessionType: updated.sessionType,
      startTime: updated.startTime,
      endTime: updated.endTime,
      amount: updated.amount,
      currency: updated.currency,
      meetingLink: updated.sessionDetails?.meetingLink,
      clinicAddress: updated.sessionDetails?.clinicAddress,
      consultantName: therapist?.professionalName || settings?.consultantName,
      instructions: updated.sessionDetails?.instructions,
    });
    emailStatus = { sent: resMail.ok, error: resMail.error || null, to: email };
  }

  await background(async () => {
    if (updated.patientId) await notify(updated.patientId, 'appointment_update', 'Your appointment has been approved and confirmed by the administration team!');
    if (therapist?.userId) await notify(therapist.userId, 'booking_confirmation', 'You have a new confirmed appointment.');
  });

  return { appt: updated, changed: true, emailStatus };
}

/** Cancels/rejects/expires/completes a booking cleanly. */
async function closeAppointment(apptId, newStatus) {
  const appt = await Appointment.findById(apptId);
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  if (!(ADMIN_TRANSITIONS[appt.bookingStatus] || []).includes(newStatus)) {
    throw new ApiError(400, `An appointment that is "${appt.bookingStatus}" cannot be changed to "${newStatus}".`);
  }
  const wasConfirmed = appt.bookingStatus === 'confirmed';
  const refunding = wasConfirmed && newStatus === 'cancelled_by_therapist';

  const set = { bookingStatus: newStatus };
  if (newStatus === 'cancelled_by_therapist' || newStatus === 'expired') {
    set.cancelledAt = new Date();
    if (!wasConfirmed) set.paymentStatus = 'failed';
  }
  if (refunding) Object.assign(set, { refundStatus: 'requested', refundAmount: appt.amount, deductionPercent: 0 });

  const updated = await Appointment.findOneAndUpdate({ _id: appt._id, bookingStatus: appt.bookingStatus }, { $set: set }, { new: true });
  if (!updated) throw new ApiError(409, 'This booking was just updated. Please refresh.');

  if (newStatus === 'cancelled_by_therapist' || newStatus === 'expired') {
    await releaseAppointmentSlot(updated, wasConfirmed ? 'blocked' : 'available');
    if (!wasConfirmed) {
      await Payment.updateMany({ appointmentId: updated._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed', needsReview: false } });
    }
    if (refunding) {
      await Payment.updateOne(
        { appointmentId: updated._id, paymentStatus: 'successful' },
        { $set: { refundStatus: 'requested', refundAmount: updated.amount, deductionPercent: 0 } }
      );
    }
    const { email, name } = await resolvePatientContact(updated);
    if (email) {
      await sendAppointmentUpdateEmail({
        to: email,
        patientName: name,
        ticketNumber: updated.ticketNumber || String(updated._id),
        sessionType: updated.sessionType,
        startTime: updated.startTime,
        status: newStatus,
      }).catch(() => {});
    }
  }
  if (updated.patientId) {
    await background(() => notify(updated.patientId, 'appointment_update', `Your appointment status has been updated to: ${newStatus}`));
  }
  return updated;
}

// ── Appointments ─────────────────────────────────────────────────────────────
export const listAppointments = asyncHandler(async (req, res) => {
  const f = {};
  if (typeof req.query.status === 'string' && req.query.status) f.bookingStatus = req.query.status;
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim().slice(0, 60)), 'i');
    const matchingUsers = await User.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }] }).select('_id').lean();
    const userIds = matchingUsers.map((u) => u._id);
    f.$or = [
      { ticketNumber: rx },
      { 'guestInfo.name': rx },
      { 'guestInfo.email': rx },
      { 'guestInfo.phone': rx },
      ...(userIds.length ? [{ patientId: { $in: userIds } }] : []),
    ];
  }

  const paged = await page(
    Appointment,
    f,
    req,
    [{ path: 'patientId', select: 'name email phone' }, { path: 'therapistId', select: 'professionalName clinicAddress' }],
    { startTime: -1 }
  );

  const payments = await Payment.find({ appointmentId: { $in: paged.items.map((i) => i._id) } }).sort({ createdAt: -1 }).lean();
  const paymentMap = new Map();
  for (const p of payments) if (!paymentMap.has(String(p.appointmentId))) paymentMap.set(String(p.appointmentId), p);

  const items = paged.items.map((o) => {
    const p = paymentMap.get(String(o._id));
    if (p) {
      o.paymentReceiptUrl = o.paymentReceiptUrl || p.receiptUrl || p.refundReceiptUrl;
      o.paymentMethod = p.method || p.provider;
      o.paymentDetails = p.walletDetails;
      o.paymentId = p._id;
    }
    if (o.bookingStatus === 'confirmed' || o.bookingStatus === 'completed') o.paymentStatus = 'paid';
    else if (o.bookingStatus === 'cancelled_by_therapist' || o.bookingStatus === 'expired') o.paymentStatus = 'failed';
    if (!o.patientId && o.guestInfo) {
      o.patientId = { name: o.guestInfo.name || 'Guest Patient', email: o.guestInfo.email || o.guestInfo.phone || 'N/A', phone: o.guestInfo.phone };
    }
    delete o.slotLock;
    return o;
  });
  res.json({ ...paged, items });
});

export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { bookingStatus, sessionDetails } = req.validated.body;
  let appointment;
  let emailStatus = null;

  if (bookingStatus === 'confirmed') {
    ({ appt: appointment, emailStatus } = await confirmAppointment(req.params.id, sessionDetails || {}));
  } else if (bookingStatus) {
    appointment = await closeAppointment(req.params.id, bookingStatus);
    if (sessionDetails) {
      const settings = await Setting.findOne().select('clinicAddress consultantName').lean();
      appointment.sessionDetails = buildSessionDetails(appointment, null, settings, sessionDetails);
      await appointment.save();
    }
  } else {
    appointment = await Appointment.findById(req.params.id);
    if (!appointment) throw new ApiError(404, 'Appointment not found.');
    const [therapist, settings] = await Promise.all([
      Therapist.findById(appointment.therapistId).select('clinicAddress professionalName').lean(),
      Setting.findOne().select('clinicAddress consultantName').lean(),
    ]);
    appointment.sessionDetails = buildSessionDetails(appointment, therapist, settings, sessionDetails);
    await appointment.save();

    const { email, name } = await resolvePatientContact(appointment);
    if (email && sessionDetails?.meetingLink) {
      const mailRes = await sendAppointmentUpdateEmail({
        to: email,
        patientName: name,
        ticketNumber: appointment.ticketNumber || String(appointment._id),
        sessionType: appointment.sessionType,
        startTime: appointment.startTime,
        meetingLink: appointment.sessionDetails?.meetingLink,
        status: appointment.bookingStatus,
        note: appointment.sessionDetails?.instructions,
      });
      emailStatus = { sent: mailRes.ok, error: mailRes.error || null, to: email };
    }
    if (appointment.patientId && sessionDetails?.meetingLink) {
      await background(() => notify(appointment.patientId, 'appointment_update', 'Your online consultation meeting link has been added/updated by the clinic!'));
    }
  }

  await audit(req, bookingStatus ? `appointment.${bookingStatus}` : 'appointment.meeting_link_updated', 'Appointment', appointment._id, {
    bookingStatus: appointment.bookingStatus,
    meetingLink: appointment.sessionDetails?.meetingLink,
  });
  const out = appointment.toObject();
  delete out.slotLock;
  res.json({ success: true, appointment: out, emailStatus });
});

export const rescheduleAppointment = asyncHandler(async (req, res) => {
  const { availabilityId } = req.validated.body;
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  if (!['pending_payment', 'pending_review', 'confirmed'].includes(appt.bookingStatus)) {
    throw new ApiError(400, 'Only active or pending appointments can be rescheduled.');
  }

  const newSlot = await Availability.findOneAndUpdate(
    { _id: availabilityId, availabilityStatus: 'available', startTime: { $gt: new Date() } },
    { $set: { availabilityStatus: appt.bookingStatus === 'confirmed' ? 'booked' : 'reserved' } },
    { new: true }
  );
  if (!newSlot) throw new ApiError(409, 'Selected time slot is no longer available.');

  const oldSlotId = appt.availabilityReference;
  appt.availabilityReference = newSlot._id;
  appt.startTime = newSlot.startTime;
  appt.endTime = newSlot.endTime;
  appt.slotLock = newSlot._id;
  await appt.save();

  if (oldSlotId && String(oldSlotId) !== String(newSlot._id)) {
    await Availability.updateOne({ _id: oldSlotId }, { $set: { availabilityStatus: 'available' } });
  }

  const { email, name } = await resolvePatientContact(appt);
  if (email) {
    await sendAppointmentUpdateEmail({
      to: email,
      patientName: name,
      ticketNumber: appt.ticketNumber || String(appt._id),
      sessionType: appt.sessionType,
      startTime: appt.startTime,
      meetingLink: appt.sessionDetails?.meetingLink,
      status: appt.bookingStatus,
      note: 'Your appointment time has been rescheduled by the clinic administration.',
    }).catch(() => {});
  }

  await audit(req, 'appointment.reschedule', 'Appointment', appt._id, { newSlotId: newSlot._id, startTime: newSlot.startTime });
  res.json({ success: true, appointment: appt });
});

export const createManualAppointment = asyncHandler(async (req, res) => {
  const {
    availabilityId, sessionType, patientName, patientEmail, patientPhone,
    notes, meetingLink, confirmImmediately, customAmount,
  } = req.validated.body;

  const slot = await Availability.findOneAndUpdate(
    { _id: availabilityId, availabilityStatus: 'available', startTime: { $gt: new Date() } },
    { $set: { availabilityStatus: confirmImmediately ? 'booked' : 'reserved' } },
    { new: true }
  );
  if (!slot) throw new ApiError(409, 'Selected slot is no longer available.');

  const [therapist, settings, existingUser] = await Promise.all([
    Therapist.findById(slot.therapistId).lean(),
    Setting.findOne().select('currency clinicAddress consultantName onlineFee clinicFee').lean(),
    User.findOne({ email: patientEmail }).select('_id').lean(),
  ]);
  if (!therapist) throw new ApiError(404, 'Consultant not found.');

  const fee = customAmount !== undefined
    ? customAmount
    : (sessionType === 'online' ? (therapist.onlineFee || settings?.onlineFee || 10000) : (therapist.clinicFee || settings?.clinicFee || 10000));

  const ticketNumber = await newTicketNumber();
  const appt = await Appointment.create({
    patientId: existingUser?._id,
    isGuest: !existingUser,
    guestInfo: { name: patientName, email: patientEmail, phone: patientPhone, whatsappNumber: patientPhone, isWhatsappSame: true },
    therapistId: therapist._id,
    availabilityReference: slot._id,
    sessionType,
    startTime: slot.startTime,
    endTime: slot.endTime,
    amount: fee,
    currency: settings?.currency || 'PKR',
    bookingStatus: confirmImmediately ? 'confirmed' : 'pending_payment',
    paymentStatus: confirmImmediately ? 'paid' : 'pending',
    ticketNumber,
    reservationToken: `HLD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    reservationExpiresAt: confirmImmediately ? undefined : new Date(Date.now() + 60 * 60 * 1000),
    slotLock: slot._id,
    notes: notes || '',
    sessionDetails: {
      meetingLink: meetingLink || undefined,
      clinicAddress: sessionType === 'clinic' ? (therapist.clinicAddress || settings?.clinicAddress || DEFAULT_CLINIC_ADDRESS) : undefined,
    },
  });

  let emailStatus = null;
  if (confirmImmediately && patientEmail) {
    const mailRes = await sendBookingConfirmationEmail({
      to: patientEmail,
      patientName,
      ticketNumber,
      sessionType,
      startTime: appt.startTime,
      endTime: appt.endTime,
      amount: appt.amount,
      currency: appt.currency,
      meetingLink: appt.sessionDetails?.meetingLink,
      clinicAddress: appt.sessionDetails?.clinicAddress,
      consultantName: therapist.professionalName || settings?.consultantName,
    });
    emailStatus = { sent: mailRes.ok, error: mailRes.error || null };
  }

  await audit(req, 'appointment.manual_create', 'Appointment', appt._id, { ticketNumber, patientEmail });
  res.status(201).json({ success: true, appointment: appt, emailStatus });
});

// ── Payments ─────────────────────────────────────────────────────────────────
export const listPayments = asyncHandler(async (req, res) => {
  const f = {};
  if (typeof req.query.status === 'string' && req.query.status) f.paymentStatus = req.query.status;
  if (req.query.from || req.query.to) {
    f.createdAt = {};
    if (req.query.from) f.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) f.createdAt.$lte = new Date(req.query.to);
  }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim().slice(0, 60)), 'i');
    const [users, appts] = await Promise.all([
      User.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }] }).select('_id').lean(),
      Appointment.find({ $or: [{ ticketNumber: rx }, { 'guestInfo.name': rx }, { 'guestInfo.email': rx }, { 'guestInfo.phone': rx }] }).select('_id').lean(),
    ]);
    f.$or = [
      { transactionReference: rx }, { receiptNumber: rx },
      ...(users.length ? [{ patientId: { $in: users.map((u) => u._id) } }] : []),
      ...(appts.length ? [{ appointmentId: { $in: appts.map((a) => a._id) } }] : []),
    ];
  }
  const paged = await page(Payment, f, req, [
    { path: 'patientId', select: 'name email phone' },
    { path: 'appointmentId', select: 'guestInfo isGuest startTime endTime sessionType ticketNumber bookingStatus paymentStatus paymentReceiptUrl amount currency refundReceiptUrl refundStatus refundAmount therapistId', populate: { path: 'therapistId', select: 'professionalName' } },
  ]);
  const items = paged.items.map((o) => {
    const appt = o.appointmentId;
    if (appt && (appt.bookingStatus === 'confirmed' || appt.bookingStatus === 'completed')) {
      o.paymentStatus = 'successful';
      o.needsReview = false;
    } else if (appt && (appt.bookingStatus === 'cancelled_by_therapist' || appt.bookingStatus === 'expired')) {
      o.paymentStatus = 'failed';
      o.needsReview = false;
    }
    if (!o.receiptUrl && appt?.paymentReceiptUrl) o.receiptUrl = appt.paymentReceiptUrl;
    if (['successful', 'failed', 'refunded'].includes(o.paymentStatus)) o.needsReview = false;
    if (!o.patientId && appt?.guestInfo) {
      o.patientId = { name: appt.guestInfo.name || 'Guest Patient', email: appt.guestInfo.email || appt.guestInfo.phone || 'N/A' };
    }
    return o;
  });
  res.json({ ...paged, items });
});

export const decidePayment = asyncHandler(async (req, res) => {
  const { decision } = req.validated.body;
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, 'Payment not found.');

  let appointment;
  let emailStatus = null;
  if (decision === 'approve') {
    let changed;
    ({ appt: appointment, changed, emailStatus } = await confirmAppointment(payment.appointmentId, {}, payment._id));
    if (!changed) {
      await Payment.updateOne({ _id: payment._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'successful', needsReview: false, verifiedAt: new Date() } });
    }
    if (!payment.receiptNumber) {
      await Payment.updateOne({ _id: payment._id, receiptNumber: { $exists: false } }, { $set: { receiptNumber: `RCT-SEM-${Date.now().toString(36).toUpperCase()}` } });
    }
  } else {
    if (payment.paymentStatus !== 'pending') throw new ApiError(409, 'Only pending payments can be rejected.');
    const current = await Appointment.findById(payment.appointmentId);
    if (!current) throw new ApiError(404, 'Appointment not found.');
    if (current.bookingStatus === 'confirmed') {
      throw new ApiError(409, 'This booking is already confirmed. Cancel it from the Appointments page instead.');
    }
    if (CONFIRMABLE.includes(current.bookingStatus)) {
      appointment = await closeAppointment(current._id, 'cancelled_by_therapist');
    } else {
      appointment = current;
      await Payment.updateOne({ _id: payment._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed', needsReview: false } });
    }
    await background(() => appointment.patientId && notify(appointment.patientId, 'payment_rejected', 'Your payment verification was rejected by administration. The slot has been released.'));
    await emailPatientStatus(appointment, 'payment_rejected');
  }
  await audit(req, `payment.${decision}`, 'Payment', payment._id, { decision, appointmentId: payment.appointmentId });
  res.json({ success: true, payment: await Payment.findById(payment._id).lean(), appointment, emailStatus });
});

// ── Refunds ──────────────────────────────────────────────────────────────────
export const listRefunds = asyncHandler(async (req, res) => {
  const f = { refundStatus: { $in: ['requested', 'refunded', 'rejected'] } };
  const paged = await page(Payment, f, req, [
    { path: 'patientId', select: 'name email' },
    { path: 'appointmentId', select: 'amount refundAmount guestInfo refundReceiptUrl' },
  ]);
  const items = paged.items.map((o) => {
    const appt = o.appointmentId;
    o.displayRefundAmount = o.refundAmount > 0 ? o.refundAmount : appt?.refundAmount > 0 ? appt.refundAmount : Math.round(o.amount * 0.9);
    return o;
  });
  res.json({ ...paged, items });
});

export const decideRefund = asyncHandler(async (req, res) => {
  const { decision } = req.validated.body;
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, 'Payment not found.');
  if (payment.refundStatus !== 'requested') throw new ApiError(400, 'There is no open refund request for this payment.');

  if (decision === 'approve') {
    const slipUrl = req.file?.publicUrl || (isLocalUploadUrl(req.body?.refundReceiptUrl) ? req.body.refundReceiptUrl : null);
    if (!slipUrl) throw new ApiError(400, 'Please attach the refund payment slip before approving.');
    const custom = Number(req.body?.refundAmount);
    const refundAmount = Number.isFinite(custom) && custom > 0
      ? Math.min(custom, payment.amount)
      : (payment.refundAmount > 0 ? payment.refundAmount : payment.amount);
    await refundPayment(payment);
    await Promise.all([
      Payment.updateOne({ _id: payment._id }, { $set: { refundReceiptUrl: slipUrl, refundStatus: 'refunded', refundAmount, refundedAt: new Date() } }),
      Appointment.updateOne({ _id: payment.appointmentId }, { $set: { refundReceiptUrl: slipUrl, refundStatus: 'refunded', refundAmount } }),
    ]);
    const refundAppt = await Appointment.findById(payment.appointmentId).lean();
    if (refundAppt) await emailPatientStatus(refundAppt, 'refunded', `Refund amount: PKR ${refundAmount.toLocaleString()}.`);
  } else {
    const r = await Payment.updateOne({ _id: payment._id, refundStatus: 'requested' }, { $set: { refundStatus: 'rejected' } });
    if (!r.modifiedCount) throw new ApiError(409, 'This refund was just updated. Please refresh.');
    await Appointment.updateOne({ _id: payment.appointmentId }, { $set: { refundStatus: 'rejected' } });
    if (payment.patientId) await background(() => notify(payment.patientId, 'refund_update', 'Your refund request was reviewed and was not approved.'));
  }
  await audit(req, `refund.${decision}`, 'Payment', payment._id, { amount: payment.amount, currency: payment.currency, mock: payment.isMock });
  res.json({ success: true, payment: await Payment.findById(payment._id).lean() });
});

// ── Logs / support ───────────────────────────────────────────────────────────
export const auditLogs = asyncHandler(async (req, res) => {
  res.json(await page(AuditLog, {}, req, { path: 'actorId', select: 'name email' }));
});

export const supportRequests = asyncHandler(async (req, res) => {
  res.json(await page(SupportRequest, {}, req));
});

// ── Full admin control: users ────────────────────────────────────────────────
export const createUser = asyncHandler(async (req, res) => {
  const { name, email, phone, password, role } = req.validated.body;
  if (await User.exists({ email })) throw new ApiError(409, 'A user with this email already exists.');
  const user = await User.create({
    name, email, phone, role,
    passwordHash: await bcrypt.hash(password, 12),
    emailVerified: true, accountStatus: 'active',
  });
  await audit(req, 'user.create', 'User', user._id, { email, role });
  res.status(201).json({ success: true, user: user.toSafe() });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (String(user._id) === String(req.user._id)) throw new ApiError(400, 'You cannot delete your own account.');
  if (user.role === 'admin' && (await User.countDocuments({ role: 'admin', accountStatus: 'active' })) <= 1) {
    throw new ApiError(400, 'This is the last active admin account and cannot be deleted.');
  }
  if (user.role === 'therapist') await Therapist.deleteOne({ userId: user._id });
  await User.deleteOne({ _id: user._id });
  await audit(req, 'user.delete', 'User', user._id, { email: user.email, role: user.role });
  res.json({ success: true });
});

export const forceLogoutUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await audit(req, 'user.force_logout', 'User', user._id, { email: user.email });
  res.json({ success: true, message: 'All sessions for this user have been signed out.' });
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+passwordHash');
  if (!user) throw new ApiError(404, 'User not found.');
  user.passwordHash = await bcrypt.hash(req.validated.body.password, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // sign out everywhere
  await user.save();
  await audit(req, 'user.password_reset', 'User', user._id, { email: user.email });
  res.json({ success: true, message: 'Password reset. The user must log in again with the new password.' });
});

export const deleteTherapist = asyncHandler(async (req, res) => {
  const t = await Therapist.findById(req.params.id);
  if (!t) throw new ApiError(404, 'Therapist not found.');
  const future = await Appointment.countDocuments({
    therapistId: t._id, bookingStatus: { $in: ['confirmed', 'pending_review', 'pending_payment'] },
    startTime: { $gt: new Date() },
  });
  if (future) throw new ApiError(409, `This consultant has ${future} upcoming appointment(s). Cancel or move them first, or suspend the profile instead.`);
  await Availability.deleteMany({ therapistId: t._id, availabilityStatus: { $in: ['available', 'blocked'] } });
  await Therapist.deleteOne({ _id: t._id });
  await audit(req, 'therapist.delete', 'Therapist', t._id, { name: t.professionalName });
  res.json({ success: true });
});

// ── Full admin control: appointments & payments ──────────────────────────────
export const updateAppointmentDetails = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  const { patientName, patientEmail, patientPhone, amount, notes, sessionType } = req.validated.body;
  appt.guestInfo = appt.guestInfo || {};
  if (patientName) appt.guestInfo.name = patientName;
  if (patientEmail) appt.guestInfo.email = patientEmail;
  if (patientPhone) { appt.guestInfo.phone = patientPhone; appt.guestInfo.whatsappNumber = patientPhone; }
  if (amount !== undefined) appt.amount = amount;
  if (notes !== undefined) appt.notes = notes;
  if (sessionType) appt.sessionType = sessionType;
  await appt.save();
  if (amount !== undefined) {
    await Payment.updateMany(
      { appointmentId: appt._id, paymentStatus: { $in: ['pending', 'successful'] } },
      { $set: { amount } },
    );
  }
  await audit(req, 'appointment.details_update', 'Appointment', appt._id, { fields: Object.keys(req.validated.body) });
  const out = appt.toObject(); delete out.slotLock;
  res.json({ success: true, appointment: out });
});

export const deleteAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  if (appt.bookingStatus === 'confirmed' && appt.startTime > new Date()) {
    throw new ApiError(409, 'This is an upcoming confirmed appointment. Cancel it first so the patient is notified and refunded.');
  }
  await Payment.deleteMany({ appointmentId: appt._id });
  if (appt.availabilityReference) {
    await Availability.updateOne(
      { _id: appt.availabilityReference, availabilityStatus: { $in: ['reserved', 'booked'] } },
      { $set: { availabilityStatus: 'available' } },
    );
  }
  await Appointment.deleteOne({ _id: appt._id });
  await audit(req, 'appointment.delete', 'Appointment', appt._id, { ticketNumber: appt.ticketNumber });
  res.json({ success: true });
});

export const deletePayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, 'Payment not found.');
  if (payment.paymentStatus === 'successful' && payment.refundStatus !== 'refunded') {
    throw new ApiError(409, 'A successful payment cannot be deleted (accounting record). Refund it first if needed.');
  }
  await Payment.deleteOne({ _id: payment._id });
  await audit(req, 'payment.delete', 'Payment', payment._id, { amount: payment.amount });
  res.json({ success: true });
});

// ── Support inbox management ─────────────────────────────────────────────────
export const updateSupportRequest = asyncHandler(async (req, res) => {
  const item = await SupportRequest.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Support message not found.');
  const { status, reply, sendEmail: shouldEmail } = req.validated.body;
  if (status) item.status = status;
  let emailStatus = null;
  if (reply) {
    item.reply = reply;
    item.repliedAt = new Date();
    item.repliedBy = req.user._id;
    if (!status) item.status = 'resolved';
    if (shouldEmail) {
      const { sendEmail } = await import('../services/notificationService.js');
      const r = await sendEmail(item.email, `Re: ${item.subject}`,
        `Assalam-o-Alaikum ${item.name},\n\n${reply}\n\n— Healing With Seema Team`);
      emailStatus = { sent: r.ok, error: r.error || null };
    }
  }
  await item.save();
  await audit(req, 'support.update', 'SupportRequest', item._id, { status: item.status, replied: Boolean(reply) });
  res.json({ success: true, item, emailStatus });
});

export const deleteSupportRequest = asyncHandler(async (req, res) => {
  const r = await SupportRequest.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw new ApiError(404, 'Support message not found.');
  await audit(req, 'support.delete', 'SupportRequest', req.params.id, {});
  res.json({ success: true });
});

// ── Broadcast to patients / consultants ──────────────────────────────────────
export const broadcast = asyncHandler(async (req, res) => {
  const { audience, subject, message, sendEmail: shouldEmail } = req.validated.body;
  const filter = audience === 'all'
    ? { role: { $in: ['patient', 'therapist'] }, accountStatus: 'active' }
    : { role: audience, accountStatus: 'active' };
  const users = await User.find(filter).select('name email').limit(5000).lean();
  const Notification = (await import('../models/Notification.js')).default;
  if (users.length) {
    await Notification.insertMany(users.map((u) => ({
      userId: u._id, notificationType: 'announcement',
      message: `${subject}: ${message}`.slice(0, 300),
    })));
  }
  let emailed = 0;
  if (shouldEmail && users.length) {
    const { sendEmail } = await import('../services/notificationService.js');
    for (const u of users.slice(0, 200)) {
      const r = await sendEmail(u.email, subject, `Assalam-o-Alaikum ${u.name},\n\n${message}\n\n— Healing With Seema Team`);
      if (r.ok) emailed += 1;
    }
  }
  await audit(req, 'broadcast.send', 'User', audience, { recipients: users.length, emailed, subject });
  res.json({ success: true, recipients: users.length, emailed });
});

// ── CSV exports (payments / appointments / users) ────────────────────────────
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const toCsv = (headers, rows) => [headers.join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');

export const exportCsv = asyncHandler(async (req, res) => {
  const type = req.params.type;
  const from = req.query.from ? new Date(req.query.from) : null;
  const to = req.query.to ? new Date(req.query.to) : null;
  const dateFilter = (field) => {
    const f = {};
    if (from && !Number.isNaN(from)) f.$gte = from;
    if (to && !Number.isNaN(to)) f.$lte = to;
    return Object.keys(f).length ? { [field]: f } : {};
  };
  let csv;
  if (type === 'payments') {
    const items = await Payment.find(dateFilter('createdAt')).sort({ createdAt: -1 }).limit(5000)
      .populate('patientId', 'name email phone')
      .populate('appointmentId', 'ticketNumber guestInfo sessionType startTime bookingStatus').lean();
    csv = toCsv(
      ['Date', 'Invoice No', 'Ticket', 'Patient', 'Email', 'Phone', 'Amount', 'Currency', 'Method', 'Status', 'Refund Status', 'Refund Amount', 'Transaction Ref'],
      items.map((p) => [p.createdAt?.toISOString(), p.receiptNumber, p.appointmentId?.ticketNumber,
        p.patientId?.name || p.appointmentId?.guestInfo?.name, p.patientId?.email || p.appointmentId?.guestInfo?.email,
        p.patientId?.phone || p.appointmentId?.guestInfo?.phone, p.amount, p.currency, p.method,
        p.paymentStatus, p.refundStatus, p.refundAmount, p.transactionReference]),
    );
  } else if (type === 'appointments') {
    const items = await Appointment.find(dateFilter('startTime')).sort({ startTime: -1 }).limit(5000)
      .populate('patientId', 'name email phone').populate('therapistId', 'professionalName').lean();
    csv = toCsv(
      ['Ticket', 'Patient', 'Email', 'Phone', 'Consultant', 'Mode', 'Start', 'End', 'Amount', 'Currency', 'Booking Status', 'Payment Status'],
      items.map((a) => [a.ticketNumber, a.patientId?.name || a.guestInfo?.name, a.patientId?.email || a.guestInfo?.email,
        a.patientId?.phone || a.guestInfo?.phone, a.therapistId?.professionalName, a.sessionType,
        a.startTime?.toISOString(), a.endTime?.toISOString(), a.amount, a.currency, a.bookingStatus, a.paymentStatus]),
    );
  } else if (type === 'users') {
    const items = await User.find({}).sort({ createdAt: -1 }).limit(5000).lean();
    csv = toCsv(['Name', 'Email', 'Phone', 'Role', 'Status', 'Email Verified', 'Joined'],
      items.map((u) => [u.name, u.email, u.phone, u.role, u.accountStatus, u.emailVerified, u.createdAt?.toISOString()]));
  } else {
    throw new ApiError(404, 'Unknown export type.');
  }
  await audit(req, 'export.csv', 'Export', type, {});
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}.csv"` });
  res.send(csv);
});

// ── Weekly schedule rules (admin decides which days/times are bookable) ──────
export const listScheduleRules = asyncHandler(async (req, res) => {
  const ScheduleRule = (await import('../models/ScheduleRule.js')).default;
  const filter = isObjectId(req.query.therapistId) ? { therapistId: req.query.therapistId } : {};
  const rules = await ScheduleRule.find(filter).sort({ createdAt: 1 }).lean();
  const counts = await Availability.aggregate([
    { $match: { sourceRuleId: { $in: rules.map((r) => r._id) }, startTime: { $gt: new Date() } } },
    { $group: { _id: { rule: '$sourceRuleId', status: '$availabilityStatus' }, count: { $sum: 1 } } },
  ]);
  const byRule = {};
  for (const c of counts) {
    byRule[c._id.rule] = byRule[c._id.rule] || {};
    byRule[c._id.rule][c._id.status] = c.count;
  }
  res.json({ success: true, rules: rules.map((r) => ({ ...r, slotCounts: byRule[r._id] || {} })) });
});

export const createScheduleRule = asyncHandler(async (req, res) => {
  const ScheduleRule = (await import('../models/ScheduleRule.js')).default;
  const { generateRuleSlots } = await import('../services/scheduleRuleService.js');
  const therapist = await Therapist.findById(req.validated.body.therapistId);
  if (!therapist) throw new ApiError(404, 'Consultant not found.');
  const rule = await ScheduleRule.create(req.validated.body);
  const gen = rule.active ? await generateRuleSlots(rule) : { created: 0 };
  await audit(req, 'schedule_rule.create', 'ScheduleRule', rule._id, { label: rule.label, created: gen.created });
  res.status(201).json({
    success: true, rule,
    message: `Schedule saved. ${gen.created} bookable slot(s) opened for the next ${rule.weeksAhead} weeks.`,
  });
});

export const updateScheduleRule = asyncHandler(async (req, res) => {
  const ScheduleRule = (await import('../models/ScheduleRule.js')).default;
  const { generateRuleSlots, clearRuleSlots } = await import('../services/scheduleRuleService.js');
  const rule = await ScheduleRule.findById(req.params.id);
  if (!rule) throw new ApiError(404, 'Schedule rule not found.');
  const wasActive = rule.active;
  Object.assign(rule, req.validated.body);
  if (rule.endTimeStr <= rule.startTimeStr) throw new ApiError(400, 'End time must be after start time.');
  await rule.save();
  let message = 'Schedule updated.';
  if (rule.active) {
    // Re-open previously blocked rule slots, then top up future weeks.
    await Availability.updateMany(
      { sourceRuleId: rule._id, availabilityStatus: 'blocked', startTime: { $gt: new Date() } },
      { $set: { availabilityStatus: 'available' } },
    );
    const gen = await generateRuleSlots(rule);
    message = `Schedule updated. ${gen.created} new slot(s) opened.`;
  } else if (wasActive) {
    const blocked = await clearRuleSlots(rule);
    message = `Schedule paused. ${blocked} future slot(s) closed for booking (existing bookings untouched).`;
  }
  await audit(req, 'schedule_rule.update', 'ScheduleRule', rule._id, { active: rule.active });
  res.json({ success: true, rule, message });
});

export const deleteScheduleRule = asyncHandler(async (req, res) => {
  const ScheduleRule = (await import('../models/ScheduleRule.js')).default;
  const { clearRuleSlots } = await import('../services/scheduleRuleService.js');
  const rule = await ScheduleRule.findById(req.params.id);
  if (!rule) throw new ApiError(404, 'Schedule rule not found.');
  const removed = await clearRuleSlots(rule, { deleteSlots: true });
  await ScheduleRule.deleteOne({ _id: rule._id });
  await audit(req, 'schedule_rule.delete', 'ScheduleRule', rule._id, { label: rule.label, removed });
  res.json({ success: true, message: `Schedule deleted. ${removed} unbooked future slot(s) removed.` });
});

export const generateScheduleRule = asyncHandler(async (req, res) => {
  const ScheduleRule = (await import('../models/ScheduleRule.js')).default;
  const { generateRuleSlots } = await import('../services/scheduleRuleService.js');
  const rule = await ScheduleRule.findById(req.params.id);
  if (!rule) throw new ApiError(404, 'Schedule rule not found.');
  if (!rule.active) throw new ApiError(400, 'This schedule is paused. Turn it on first.');
  const gen = await generateRuleSlots(rule);
  res.json({ success: true, ...gen, message: `${gen.created} new slot(s) opened (${gen.skipped} already existed).` });
});
