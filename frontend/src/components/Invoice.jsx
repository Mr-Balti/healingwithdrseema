import { formatCurrency } from '../utils/formatCurrency.js';
import { formatDateTime, formatDay, formatTime } from '../utils/formatDate.js';

const METHOD_LABELS = {
  easypaisa: 'EasyPaisa', jazzcash: 'JazzCash', raast: 'Raast / Bank Transfer',
  bank: 'Bank Transfer', gateway: 'Online Payment', stripe: 'Card (Stripe)',
  card: 'Card', mock: 'Test Payment',
};

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function wordsUnder1000(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)]); n %= 10; }
  if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}

export function amountInWords(amount) {
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Zero Rupees Only';
  const scales = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']];
  const parts = [];
  for (const [value, label] of scales) {
    if (n >= value) { parts.push(`${wordsUnder1000(Math.floor(n / value))} ${label}`); n %= value; }
  }
  if (n > 0) parts.push(wordsUnder1000(n));
  return `${parts.join(' ')} Rupees Only`;
}

/**
 * Professional A4 invoice / bill. Used by the patient slip page and by admin
 * (Payments & Appointments) so every printed bill looks identical.
 * The invoice number is stable: it comes from the payment record, and the
 * fallback is derived from the appointment ticket — never from the clock,
 * so re-printing always produces the same bill.
 */
export default function Invoice({ appointment: a, payment: p, settings = {} }) {
  if (!a) return null;
  const currency = a.currency || p?.currency || settings.currency || 'PKR';
  const total = Number(p?.amount ?? a.amount ?? 0);
  const refundAmount = Number(p?.refundAmount ?? a.refundAmount ?? 0);
  const refunded = (p?.refundStatus || a.refundStatus) === 'refunded' && refundAmount > 0;
  const isPaid = p?.paymentStatus === 'successful'
    || ['confirmed', 'completed'].includes(a.bookingStatus)
    || a.paymentStatus === 'paid';
  const paid = isPaid ? total : 0;
  const balance = Math.max(0, total - paid);
  const ticket = a.ticketNumber || `SEM-${String(a._id || '').slice(-6).toUpperCase()}-PK`;
  const invoiceNo = p?.receiptNumber || `INV-${ticket}`;
  const issuedAt = p?.verifiedAt || p?.createdAt || a.createdAt || a.startTime;
  const patientName = a.patient?.name || a.patientId?.name || a.guestInfo?.name || 'Valued Patient';
  const patientPhone = a.patient?.phone || a.patientId?.phone || a.guestInfo?.phone || '';
  const patientEmail = a.patient?.email || a.patientId?.email || a.guestInfo?.email || '';
  const consultant = a.therapist?.professionalName || a.therapistId?.professionalName
    || settings.consultantName || 'Dr. Seema Ahmed';
  const duration = a.startTime && a.endTime
    ? Math.max(15, Math.round((new Date(a.endTime) - new Date(a.startTime)) / 60000))
    : (settings.sessionDurationMinutes || 40);
  const mode = a.sessionType === 'online' ? 'Online Video Consultation' : 'In-Clinic Consultation';
  const method = METHOD_LABELS[p?.method || a.paymentMethod] || (p?.method || a.paymentMethod || '—');
  const txn = p?.transactionReference || '—';

  return (
    <section className="invoice-sheet" aria-label={`Invoice ${invoiceNo}`}>
      <header className="invoice-head">
        <div className="invoice-brand">
          <img src={settings.logoUrl || '/images/logo.webp'} alt="" className="invoice-logo" />
          <div>
            <strong>{settings.clinicName || 'Healing With Seema'}</strong>
            <span>{settings.consultantTitle || 'Consultant Clinical Psychologist'}</span>
            <span>{settings.clinicAddress || 'Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad'}</span>
            <span>
              {settings.supportPhone || '+92 340 8013664'}
              {settings.supportEmail ? ` · ${settings.supportEmail}` : ''}
            </span>
          </div>
        </div>
        <div className="invoice-title">
          <h2>INVOICE</h2>
          <span className={`invoice-stamp ${isPaid ? 'is-paid' : 'is-due'}`}>
            {refunded ? 'REFUNDED' : isPaid ? 'PAID' : 'PAYMENT DUE'}
          </span>
        </div>
      </header>

      <div className="invoice-meta">
        <div>
          <h3>Billed To</h3>
          <strong>{patientName}</strong>
          {patientPhone && <span>{patientPhone}</span>}
          {patientEmail && <span>{patientEmail}</span>}
        </div>
        <dl>
          <div><dt>Invoice No</dt><dd>{invoiceNo}</dd></div>
          <div><dt>Appointment ID</dt><dd>{ticket}</dd></div>
          <div><dt>Issue Date</dt><dd>{issuedAt ? formatDay(issuedAt) : '—'}</dd></div>
          <div><dt>Consultant</dt><dd>{consultant}</dd></div>
        </dl>
      </div>

      <table className="invoice-table">
        <thead>
          <tr><th>#</th><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td>
              <strong>{mode}</strong>
              <span>
                {a.startTime ? `${formatDay(a.startTime)} at ${formatTime(a.startTime)} PKT` : ''}
                {` · ${duration} minutes · with ${consultant}`}
              </span>
            </td>
            <td>1</td>
            <td>{formatCurrency(total, currency)}</td>
            <td>{formatCurrency(total, currency)}</td>
          </tr>
        </tbody>
      </table>

      <div className="invoice-bottom">
        <div className="invoice-payinfo">
          <h3>Payment Details</h3>
          <p><span>Method</span><strong>{method}</strong></p>
          <p><span>Transaction Ref</span><strong>{txn}</strong></p>
          <p><span>Session</span><strong>{a.startTime ? formatDateTime(a.startTime) : '—'} PKT</strong></p>
          <p className="invoice-words">Amount in words: <strong>{amountInWords(total)}</strong></p>
        </div>
        <dl className="invoice-totals">
          <div><dt>Subtotal</dt><dd>{formatCurrency(total, currency)}</dd></div>
          <div><dt>Discount</dt><dd>{formatCurrency(0, currency)}</dd></div>
          <div className="is-grand"><dt>Total</dt><dd>{formatCurrency(total, currency)}</dd></div>
          <div><dt>Paid</dt><dd>{formatCurrency(paid, currency)}</dd></div>
          {refunded && <div><dt>Refunded</dt><dd>−{formatCurrency(refundAmount, currency)}</dd></div>}
          <div className="is-balance"><dt>Balance Due</dt><dd>{formatCurrency(balance, currency)}</dd></div>
        </dl>
      </div>

      <footer className="invoice-foot">
        <div className="invoice-terms">
          <strong>Terms</strong>
          <span>
            Please arrive / join 10 minutes before your session. Rescheduling and refunds follow the
            clinic cancellation policy shared at booking. This is a computer-generated invoice;
            verify it with your Appointment ID {ticket}.
          </span>
        </div>
        <div className="invoice-sign">
          <span className="invoice-sign-line" />
          <strong>Authorised Signature</strong>
          <span>{settings.clinicName || 'Healing With Seema'}</span>
        </div>
      </footer>
    </section>
  );
}
