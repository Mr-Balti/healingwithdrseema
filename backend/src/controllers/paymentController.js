import Payment from '../models/Payment.js';
import Appointment from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isProd } from '../config/env.js';
import { paymentConfig } from '../config/payment.js';
import { sha256, timingSafeEqualHex } from '../utils/helpers.js';
import { createCheckout, applyVerifiedResult } from '../services/paymentService.js';
import { emailStatus } from './appointmentController.js';

/**
 * Only the owner (logged-in patient), a guest holding the booking key, or an admin may act on an appointment.
 * (The old check was skipped completely for anonymous callers, so anyone could pay for / upload to any booking.)
 */
async function authorizeAppointment(req, appointmentId) {
  const appt = await Appointment.findById(appointmentId).select('+accessKeyHash');
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  const isAdmin = req.user?.role === 'admin';
  const isOwner = Boolean(req.user && appt.patientId && String(appt.patientId) === String(req.user._id));
  const key = req.get('x-booking-key');
  const isGuestOwner = Boolean((appt.isGuest || !appt.patientId) && key && timingSafeEqualHex(sha256(key), appt.accessKeyHash));
  if (!isAdmin && !isOwner && !isGuestOwner) throw new ApiError(404, 'Appointment not found.');
  return appt;
}

// ── Gateway checkout (only for a REAL provider; unused by the current manual-receipt UI) ──
export const checkout = asyncHandler(async (req, res) => {
  if (paymentConfig.isMock) throw new ApiError(503, 'Online payment gateway is not enabled.');
  const appt = await authorizeAppointment(req, req.validated.body.appointmentId);
  const payment = await createCheckout(appt, req.validated.body);
  res.status(201).json({ success: true, payment, mock: false });
});

// Disabled: this endpoint created a payment and marked it PAID immediately, with no money received.
export const processPayment = (_req, res) => {
  res.status(410).json({ success: false, message: 'This payment method is no longer available. Please upload your payment receipt instead.' });
};

// Test-only simulator: unavailable in production, and requires ownership.
export const mockComplete = asyncHandler(async (req, res) => {
  if (isProd || !paymentConfig.isMock) throw new ApiError(404, 'Route not found.');
  const { paymentId, outcome } = req.validated.body;
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new ApiError(404, 'Payment not found.');
  await authorizeAppointment(req, payment.appointmentId);
  const result = await applyVerifiedResult({ transactionReference: payment.transactionReference, status: outcome, amount: payment.amount });
  res.json({ success: true, payment: result });
});

// Real providers will post here. Until one is configured and its signature check is wired, refuse.
export const webhook = (_req, res) => {
  res.status(501).json({ success: false, message: 'No payment provider webhook is configured.' });
};

export const myPayments = asyncHandler(async (req, res) => {
  const items = await Payment.find({ patientId: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, items });
});

export const getPayment = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Please log in to continue.');
  const filter = req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, patientId: req.user._id };
  const payment = await Payment.findOne(filter).lean();
  if (!payment) throw new ApiError(404, 'Payment not found.');
  res.json({ success: true, payment });
});

// ── Manual receipt upload (Easypaisa / JazzCash / Raast / bank transfer) ─────
export const uploadManualReceipt = asyncHandler(async (req, res) => {
  const { appointmentId, method, walletDetails: rawWallet } = req.validated.body;
  if (!req.file?.publicUrl) throw new ApiError(400, 'Payment receipt screenshot is required.');

  const appt = await authorizeAppointment(req, appointmentId);

  // A receipt can only be attached while the booking is waiting for payment and the hold is alive.
  if (appt.bookingStatus !== 'pending_payment') throw new ApiError(400, 'This booking is not waiting for payment.');
  if (appt.reservationExpiresAt && appt.reservationExpiresAt <= new Date()) {
    throw new ApiError(410, 'This reservation has expired. Please book again.');
  }

  let walletDetails;
  if (rawWallet) {
    try {
      const w = JSON.parse(rawWallet);
      walletDetails = {
        walletType: String(w.walletType || method).slice(0, 40),
        accountNumber: String(w.accountNumber || '').slice(0, 60),
        accountTitle: String(w.accountTitle || '').slice(0, 100),
      };
    } catch {
      throw new ApiError(400, 'Invalid payment details.');
    }
  }

  const receiptUrl = req.file.publicUrl;

  // Claim the booking atomically so two uploads cannot both succeed.
  const claimed = await Appointment.findOneAndUpdate(
    { _id: appt._id, bookingStatus: 'pending_payment' },
    { $set: { bookingStatus: 'pending_review', paymentStatus: 'pending', paymentReceiptUrl: receiptUrl }, $unset: { reservationExpiresAt: 1 } },
    { new: true }
  ).populate('therapistId', 'professionalName profileImage clinicAddress');
  if (!claimed) throw new ApiError(409, 'This booking was just updated. Please refresh.');

  let payment;
  try {
    payment = await Payment.create({
      appointmentId: appt._id,
      patientId: req.user?._id || appt.patientId,
      provider: method,
      isMock: false,
      method,
      walletDetails,
      receiptUrl,
      transactionReference: `MANUAL-${Date.now().toString(36).toUpperCase()}-${sha256(receiptUrl).slice(0, 6).toUpperCase()}`,
      amount: appt.amount, // ALWAYS the server-side price, never the browser's
      currency: appt.currency || 'PKR',
      paymentStatus: 'pending',
      needsReview: true,
    });
  } catch (err) {
    // Put the booking back exactly as it was so the patient can try again.
    await Appointment.updateOne(
      { _id: appt._id, bookingStatus: 'pending_review' },
      { $set: { bookingStatus: 'pending_payment', reservationExpiresAt: appt.reservationExpiresAt }, $unset: { paymentReceiptUrl: 1 } }
    );
    throw err;
  }

  await emailStatus(claimed, 'pending_review');
  res.status(201).json({
    success: true,
    payment,
    appointment: claimed,
    message: 'Payment receipt uploaded successfully! Awaiting admin verification.',
  });
});
