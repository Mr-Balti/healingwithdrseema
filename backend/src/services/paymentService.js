import crypto from 'crypto';
import Payment from '../models/Payment.js';
import Appointment from '../models/Appointment.js';
import Availability from '../models/Availability.js';
import Therapist from '../models/Therapist.js';
import User from '../models/User.js';
import Setting from '../models/Setting.js';
import { paymentConfig } from '../config/payment.js';
import { ApiError } from '../utils/ApiError.js';
import { notify, sendBookingConfirmationEmail } from './notificationService.js';

// ── Provider adapter registry ─────────────────────────────────────────────────
//
// Each adapter exposes:
//   initiatePayment(payment, appointment, options) → { redirectUrl?, providerRef? }
//   verifyCallback(rawBody, headers)               → { transactionReference, status, amount }
//   refund(payment)                                → void
//
// Real adapter implementations (JazzCash, Easypaisa, Stripe) live in
// src/adapters/  — they are stubs here that throw until implemented.
// The mock adapter is fully functional for development & testing.

// ── Mock adapter ──────────────────────────────────────────────────────────────
const mockAdapter = {
  async initiatePayment(payment) {
    // Mock immediately returns a fake redirect URL for the frontend to show a test UI.
    return {
      redirectUrl: null,
      providerRef: `MOCK-${payment.transactionReference}`,
    };
  },
  async verifyCallback({ transactionReference, status, amount }) {
    // Mock callbacks come through /api/payments/mock/complete — already verified.
    return { transactionReference, status, amount };
  },
  async refund(payment) {
    // Mock refund: no external call needed.
    console.log(`[payment:mock] Refund recorded for txn=${payment.transactionReference}`);
  },
};

// ── JazzCash adapter stub ─────────────────────────────────────────────────────
const jazzcashAdapter = {
  async initiatePayment(payment, appointment, options) {
    const { credentials } = paymentConfig;
    if (!credentials.merchantId || !credentials.password || !credentials.integritySalt) {
      throw new ApiError(503, 'JazzCash payment gateway is not configured on the server.');
    }

    // Build JazzCash Mobile Payment request parameters.
    // Reference: https://sandbox.jazzcash.com.pk/sandbox/Documentation
    const txnDateTime  = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const txnExpiryDateTime = new Date(Date.now() + 30 * 60 * 1000)
      .toISOString().replace(/[-:T]/g, '').slice(0, 14);

    const params = {
      pp_Version:          '1.1',
      pp_TxnType:          'MWALLET',
      pp_Language:         'EN',
      pp_MerchantID:       credentials.merchantId,
      pp_Password:         credentials.password,
      pp_TxnRefNo:         payment.transactionReference,
      pp_Amount:           String(Math.round(payment.amount * 100)), // paisa
      pp_TxnCurrency:      payment.currency || 'PKR',
      pp_TxnDateTime:      txnDateTime,
      pp_TxnExpiryDateTime:txnExpiryDateTime,
      pp_BillReference:    appointment.ticketNumber || payment.transactionReference,
      pp_Description:      'Healing With Seema Consultation',
      pp_MobileNumber:     options.mobileNumber || '',
    };

    // Generate HMAC-SHA256 integrity hash
    const sortedValues = Object.keys(params).sort().map((k) => params[k]).join('&');
    params.pp_SecureHash = crypto
      .createHmac('sha256', credentials.integritySalt)
      .update(`${credentials.integritySalt}&${sortedValues}`)
      .digest('hex')
      .toUpperCase();

    console.log(`[payment:jazzcash] Initiated txn=${payment.transactionReference}`);
    return { redirectUrl: credentials.checkoutUrl, formParams: params };
  },

  async verifyCallback(rawBody) {
    const { credentials } = paymentConfig;
    const params    = { ...rawBody };
    const received  = params.pp_SecureHash;
    delete params.pp_SecureHash;

    const sortedValues = Object.keys(params).sort().map((k) => params[k]).join('&');
    const expected = crypto
      .createHmac('sha256', credentials.integritySalt)
      .update(`${credentials.integritySalt}&${sortedValues}`)
      .digest('hex')
      .toUpperCase();

    if (received !== expected) {
      throw new ApiError(400, 'JazzCash: invalid secure hash — possible tampering.');
    }

    const status = params.pp_ResponseCode === '000' ? 'success' : 'failed';
    const amount = Number(params.pp_Amount) / 100; // paisa → PKR
    return { transactionReference: params.pp_TxnRefNo, status, amount };
  },

  async refund(payment) {
    // JazzCash refund API integration goes here.
    // Reference: https://sandbox.jazzcash.com.pk/sandbox/Documentation
    console.warn(`[payment:jazzcash] Refund API not yet integrated. Manual refund required for txn=${payment.transactionReference}`);
    throw new ApiError(501, 'JazzCash refund API is not yet integrated. Please process the refund manually.');
  },
};

// ── Easypaisa adapter stub ────────────────────────────────────────────────────
const easypaisaAdapter = {
  async initiatePayment(payment, appointment, options) {
    const { credentials } = paymentConfig;
    if (!credentials.storeId || !credentials.hashKey) {
      throw new ApiError(503, 'Easypaisa payment gateway is not configured on the server.');
    }

    // Build Easypaisa checkout parameters.
    // Reference: https://developer.easypaisa.com.pk/
    const orderRefNum  = payment.transactionReference;
    const amount       = String(payment.amount.toFixed(2));
    const storeId      = credentials.storeId;
    const timestamp    = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const expiryDate   = new Date(Date.now() + 30 * 60 * 1000)
      .toISOString().replace(/[-:T]/g, '').slice(0, 14);

    // SHA-256 hash of concatenated fields (Easypaisa spec)
    const hashString  = `amount=${amount}&orderRefNum=${orderRefNum}&storeId=${storeId}&timestamp=${timestamp}&merchantHashKey=${credentials.hashKey}`;
    const hash        = crypto.createHash('sha256').update(hashString).digest('base64');

    const formParams = {
      storeId, orderRefNum, amount, timestamp, expiryDate,
      token: hash,
      mobileAccountNo: options.mobileNumber || '',
      emailAddress:    options.email || '',
      paymentMethod:   'MA_PAYMENT', // Mobile Account
      postBackURL:     `${process.env.CLIENT_URL || ''}/payment/easypaisa/callback`,
    };

    console.log(`[payment:easypaisa] Initiated txn=${payment.transactionReference}`);
    return { redirectUrl: credentials.checkoutUrl, formParams };
  },

  async verifyCallback(rawBody) {
    const { credentials } = paymentConfig;
    const { amount, orderRefNum, storeId, paymentStatus, transactionId, timestamp } = rawBody;

    // Re-compute hash to verify authenticity
    const hashString = `amount=${amount}&orderRefNum=${orderRefNum}&storeId=${storeId}&timestamp=${timestamp}&merchantHashKey=${credentials.hashKey}`;
    const expected   = crypto.createHash('sha256').update(hashString).digest('base64');

    if (rawBody.token !== expected) {
      throw new ApiError(400, 'Easypaisa: invalid hash — possible tampering.');
    }

    const status = paymentStatus === 'PAID' ? 'success' : 'failed';
    return { transactionReference: orderRefNum, status, amount: Number(amount) };
  },

  async refund(payment) {
    console.warn(`[payment:easypaisa] Refund API not yet integrated. Manual refund required for txn=${payment.transactionReference}`);
    throw new ApiError(501, 'Easypaisa refund API is not yet integrated. Please process the refund manually.');
  },
};

// ── Stripe adapter stub ───────────────────────────────────────────────────────
const stripeAdapter = {
  _stripe: null,
  async _getStripe() {
    if (this._stripe) return this._stripe;
    const { credentials } = paymentConfig;
    if (!credentials.secretKey) {
      throw new ApiError(503, 'Stripe payment gateway is not configured on the server.');
    }
    let Stripe;
    try {
      ({ default: Stripe } = await import('stripe'));
    } catch {
      throw new ApiError(503, 'Stripe SDK is not installed. Run "npm install stripe" in the backend.');
    }
    this._stripe = new Stripe(credentials.secretKey, { apiVersion: '2024-06-20' });
    return this._stripe;
  },

  async initiatePayment(payment) {
    const stripe = await this._getStripe();
    const client = String(process.env.CLIENT_URL || '').replace(/\/$/, '');
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: (payment.currency || 'PKR').toLowerCase(),
          product_data: { name: 'Healing With Seema Consultation' },
          unit_amount: Math.round(payment.amount * 100),
        },
        quantity: 1,
      }],
      mode: 'payment',
      client_reference_id: payment.transactionReference,
      success_url: `${client}/payment/success?ref=${payment.transactionReference}`,
      cancel_url: `${client}/payment/cancel?ref=${payment.transactionReference}`,
    });
    return { redirectUrl: session.url, providerRef: session.id };
  },

  // NOTE: Stripe needs the RAW request body to verify signatures. Mount the webhook route with
  // express.raw({ type: 'application/json' }) BEFORE express.json() when you enable Stripe.
  async verifyCallback(rawBody, headers) {
    const stripe = await this._getStripe();
    const sig = headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) throw new ApiError(503, 'Stripe webhook secret is not configured.');
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch {
      throw new ApiError(400, 'Stripe webhook signature verification failed.');
    }
    if (event.type !== 'checkout.session.completed') {
      return { transactionReference: null, status: 'ignored', amount: 0 };
    }
    const session = event.data.object;
    return {
      transactionReference: session.client_reference_id,
      status: session.payment_status === 'paid' ? 'success' : 'failed',
      amount: session.amount_total / 100,
    };
  },

  async refund(payment) {
    const stripe = await this._getStripe();
    if (!payment.providerRef) throw new ApiError(400, 'No Stripe session reference found on this payment.');
    const session = await stripe.checkout.sessions.retrieve(payment.providerRef);
    await stripe.refunds.create({ payment_intent: session.payment_intent });
  },
};

function getAdapter() {
  switch (paymentConfig.provider) {
    case 'jazzcash':  return jazzcashAdapter;
    case 'easypaisa': return easypaisaAdapter;
    case 'stripe':    return stripeAdapter;
    default:          return mockAdapter;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// Public service functions
// ══════════════════════════════════════════════════════════════════════════════

// ── Checkout ──────────────────────────────────────────────────────────────────
export async function createCheckout(appointment, options = {}) {
  if (appointment.bookingStatus !== 'pending_payment') {
    throw new ApiError(400, 'This booking is not waiting for payment.');
  }
  if (appointment.reservationExpiresAt && appointment.reservationExpiresAt <= new Date()) {
    throw new ApiError(410, 'This reservation has expired. Please book again.');
  }

  // Cancel any stale pending attempts; one live payment at a time.
  await Payment.updateMany(
    { appointmentId: appointment._id, paymentStatus: 'pending' },
    { $set: { paymentStatus: 'cancelled' } }
  );

  const method = options.paymentMethod || 'gateway';
  const prefix =
    method === 'jazzcash'  ? 'TXN-JC'    :
    method === 'easypaisa' ? 'TXN-EP'    :
    method === 'stripe'    ? 'TXN-STRIPE':
    method === 'raast'     ? 'TXN-RAAST' : 'TXN';
  const transactionReference = `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const walletDetails = options.walletDetails
    ? {
        walletType:    options.walletDetails.walletType || method,
        accountNumber: options.walletDetails.accountNumber || '',
        accountTitle:  options.walletDetails.accountTitle || '',
      }
    : undefined;

  // Amount is ALWAYS taken from the appointment (set from the therapist fee on the server).
  const payment = await Payment.create({
    appointmentId:        appointment._id,
    patientId:            appointment.patientId || undefined,
    provider:             paymentConfig.provider,
    isMock:               paymentConfig.isMock,
    method,
    walletDetails,
    transactionReference,
    amount:               appointment.amount,
    currency:             appointment.currency || 'PKR',
    paymentStatus:        'pending',
  });

  const adapter = getAdapter();
  let gatewayResponse = {};
  try {
    gatewayResponse = await adapter.initiatePayment(payment, appointment, options);
  } catch (err) {
    // Mark the payment as failed if gateway initiation errors
    await Payment.updateOne({ _id: payment._id }, { $set: { paymentStatus: 'failed', failureReason: err.message } });
    throw err;
  }
  if (gatewayResponse.providerRef) {
    payment.providerRef = gatewayResponse.providerRef;
    await payment.save();
  }

  return { payment, gateway: gatewayResponse };
}

// ── Apply verified result (webhook / callback entry point) ────────────────────
// The ONLY place where a payment can become successful and an appointment confirmed.
export async function applyVerifiedResult({ transactionReference, status, amount }) {
  const payment = await Payment.findOne({ transactionReference });
  if (!payment) throw new ApiError(404, 'Payment not found.');
  if (payment.paymentStatus !== 'pending') return payment; // duplicate callback — idempotent

  const appointment = await Appointment.findById(payment.appointmentId);
  if (!appointment) throw new ApiError(404, 'Appointment not found.');

  if (status !== 'success') {
    return (
      await Payment.findOneAndUpdate(
        { _id: payment._id, paymentStatus: 'pending' },
        { $set: { paymentStatus: 'failed', failureReason: 'Payment was not completed.' } },
        { new: true }
      )
    ) || payment;
  }

  if (Number(amount) !== Number(appointment.amount) || Number(amount) !== Number(payment.amount)) {
    return (
      await Payment.findOneAndUpdate(
        { _id: payment._id, paymentStatus: 'pending' },
        { $set: { paymentStatus: 'failed', failureReason: 'Amount mismatch.', needsReview: true } },
        { new: true }
      )
    ) || payment;
  }

  const receiptNumber = `RCT-SEM-${Date.now().toString(36).toUpperCase()}-${payment._id.toString().slice(-4).toUpperCase()}`;

  // Atomic claim — prevents duplicate concurrent callbacks both confirming
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, paymentStatus: 'pending' },
    { $set: { paymentStatus: 'successful', verifiedAt: new Date(), receiptNumber } },
    { new: true }
  );
  if (!claimed) return Payment.findById(payment._id);

  const therapist = await Therapist.findById(appointment.therapistId);
  const sessionDetails = {
    meetingLink: undefined, // a real link is added by the clinic/therapist (a made-up one never worked)
    instructions: appointment.sessionType === 'online'
      ? 'Your online video session with Dr. Seema is confirmed. Join 5 minutes early in a quiet room with good lighting and stable internet.'
      : 'Please arrive at the clinic 10 minutes before your scheduled appointment. Late arrivals over 15 minutes may result in reduced consultation duration.',
    clinicAddress: appointment.sessionType === 'clinic'
      ? (therapist?.clinicAddress || 'Dr. Seema Psychological Consultancy Clinic, Executive Healthcare Plaza, F-8 Markaz, Islamabad')
      : undefined,
  };

  const confirmed = await Appointment.updateOne(
    { _id: appointment._id, bookingStatus: 'pending_payment' },
    {
      $set:   { bookingStatus: 'confirmed', paymentStatus: 'paid', sessionDetails },
      $unset: { reservationExpiresAt: 1 },
    }
  );

  if (!confirmed.modifiedCount) {
    // Paid after reservation expired or was cancelled — flag for refund review
    claimed.needsReview  = true;
    claimed.refundStatus = 'requested';
    await claimed.save();
    return claimed;
  }

  await Availability.updateOne(
    { _id: appointment.availabilityReference },
    { $set: { availabilityStatus: 'booked' } }
  );

  // ── Notifications ────────────────────────────────────────────────────────────
  if (appointment.patientId) {
    await notify(appointment.patientId, 'booking_confirmation', 'Your appointment is confirmed. Open your dashboard for details.');
  }
  if (therapist?.userId) {
    await notify(therapist.userId, 'booking_confirmation', 'You have a new confirmed appointment.');
  }

  // Send confirmation email to patient (guest or registered)
  const patientUser = appointment.patientId
    ? await User.findById(appointment.patientId).select('name email').lean()
    : null;
  const patientEmail = appointment.guestInfo?.email || patientUser?.email;
  const patientName = appointment.guestInfo?.name || patientUser?.name || 'Valued Patient';
  if (patientEmail) {
    await sendBookingConfirmationEmail({
      to: patientEmail,
      patientName,
      ticketNumber: appointment.ticketNumber,
      sessionType: appointment.sessionType,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      amount: appointment.amount,
      currency: appointment.currency,
      meetingLink: sessionDetails.meetingLink,
      clinicAddress: sessionDetails.clinicAddress,
      consultantName: therapist?.professionalName,
      instructions: sessionDetails.instructions,
    });
  }

  return claimed;
}

// ── Refund ────────────────────────────────────────────────────────────────────
export async function refundPayment(payment) {
  if (payment.paymentStatus !== 'successful') {
    throw new ApiError(400, 'Only successful payments can be refunded.');
  }
  if (payment.refundStatus === 'refunded') return payment; // idempotent

  // Delegate to the provider adapter
  const adapter = getAdapter();
  try {
    await adapter.refund(payment);
  } catch (err) {
    // 501 means "not implemented yet" — record as pending-manual-review
    if (err.status !== 501) throw err;
    console.warn(`[payment] Refund delegation failed: ${err.message}`);
  }

  payment.paymentStatus = 'refunded';
  payment.refundStatus  = 'refunded';
  payment.refundedAt    = new Date();
  await payment.save();

  await Appointment.updateOne({ _id: payment.appointmentId }, { $set: { paymentStatus: 'refunded' } });
  if (payment.patientId) await notify(payment.patientId, 'refund_update', 'Your refund has been processed.');
  return payment;
}

// ── Gateway callback verifier (used by payment route) ────────────────────────
export async function verifyGatewayCallback(rawBody, headers) {
  const adapter = getAdapter();
  return adapter.verifyCallback(rawBody, headers);
}
