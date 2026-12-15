import nodemailer from 'nodemailer';
import Notification from '../models/Notification.js';
import Setting from '../models/Setting.js';
import { env } from '../config/env.js';
import { escapeHtml, DEFAULT_CLINIC_ADDRESS } from '../utils/helpers.js';
import { decryptSecret } from '../utils/secretBox.js';

// ── Transporter (lazy-initialised, reset when admin changes SMTP settings) ──

let _transport = null;
let _transportKey = '';

export function resetMailTransport() {
  _transport = null;
  _transportKey = '';
}

async function resolveMailConfig() {
  let db = null;
  try {
    db = await Setting.findOne()
      .select('+smtpPass +brevoApiKey smtpHost smtpPort smtpUser smtpFrom clinicName consultantName clinicAddress clinicMapUrl adminWhatsapp notifyAdminEmail sendAdminBookingCopy')
      .lean();
  } catch {
    // DB may not be ready in standalone script tests
  }

  const smtpHost = (db?.smtpHost || env.smtpHost || '').trim();
  const smtpPort = Number(db?.smtpPort || env.smtpPort || 587);
  const smtpUser = (db?.smtpUser || env.smtpUser || '').trim();
  const smtpPass = (decryptSecret(db?.smtpPass) || env.smtpPass || '').trim();
  const smtpFrom = (db?.smtpFrom || env.smtpFrom || `${db?.clinicName || 'Healing With Seema'} <${smtpUser || 'no-reply@healingwithseema.com'}>`).trim();

  return {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpFrom,
    brevoApiKey: (decryptSecret(db?.brevoApiKey) || '').trim(),
    clinicName: db?.clinicName || 'Healing With Seema',
    consultantName: db?.consultantName || 'Dr. Seema Ahmed',
    clinicAddress: db?.clinicAddress || DEFAULT_CLINIC_ADDRESS,
    clinicMapUrl: db?.clinicMapUrl || 'https://maps.google.com/?q=F-8+Markaz+Islamabad',
    adminWhatsapp: db?.adminWhatsapp || '923408013664',
    notifyAdminEmail: db?.notifyAdminEmail || '',
    sendAdminBookingCopy: Boolean(db?.sendAdminBookingCopy),
  };
}

async function getTransport() {
  const cfg = await resolveMailConfig();
  const { smtpHost, smtpPort, smtpUser, smtpPass } = cfg;

  if (!smtpHost || !smtpUser || !smtpPass) {
    return { transport: null, cfg };
  }

  const key = `${smtpHost}:${smtpPort}:${smtpUser}:${smtpPass.slice(0, 6)}`;
  if (_transport && _transportKey === key) {
    return { transport: _transport, cfg };
  }

  _transport = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    // Port 465 uses implicit TLS; 587/other ports use STARTTLS
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    tls: {
      rejectUnauthorized: env.nodeEnv === 'production',
    },
  });
  _transportKey = key;

  return { transport: _transport, cfg };
}

function emailLayout({ clinicName = 'Healing With Seema', title, subtitle = 'Clinical Psychology & Mental Health', bodyHtml }) {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;padding:0;background:#f3f7f7;font-family:Arial,Helvetica,sans-serif;color:#173d43;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f7;padding:28px 12px;">
        <tr><td align="center">
          <table width="580" cellpadding="0" cellspacing="0"
                 style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:580px;width:100%;border:1px solid #d7e7e8;">
            <tr>
              <td style="background:linear-gradient(135deg,#0f4c5c,#177e89);padding:28px 36px;text-align:center;">
                <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.4px;">
                  ${escapeHtml(clinicName)}
                </h1>
                <p style="margin:6px 0 0;color:rgba(255,255,255,.88);font-size:13px;">
                  ${escapeHtml(subtitle)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 36px;">
                ${title ? `<h2 style="margin:0 0 14px;font-size:20px;color:#0f4c5c;">${escapeHtml(title)}</h2>` : ''}
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="background:#f0f9f9;padding:18px 36px;text-align:center;border-top:1px solid #e1eff0;">
                <p style="margin:0;font-size:12px;color:#64748b;">
                  &copy; ${new Date().getFullYear()} ${escapeHtml(clinicName)} &middot; Islamabad, Pakistan
                </p>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Sends an email via Nodemailer.
 * Returns { ok: boolean, messageId?: string, error?: string, fallback?: boolean }.
 */
export async function sendEmail(to, subject, text, html) {
  to = String(to || '').replace(/[\r\n]/g, '').trim();
  subject = String(subject || '').replace(/[\r\n]/g, ' ').trim();
  if (!to) return { ok: false, error: 'Missing recipient email address.' };

  const { transport, cfg } = await getTransport();

  // Preferred: Brevo HTTPS API (works where SMTP ports are blocked, e.g. Railway).
  if (cfg.brevoApiKey) {
    const fromMatch = /^(.*?)\s*<([^>]+)>$/.exec(cfg.smtpFrom || '');
    const senderEmail = (fromMatch ? fromMatch[2] : cfg.smtpUser || '').trim();
    const senderName = (fromMatch ? fromMatch[1].trim() : cfg.clinicName) || cfg.clinicName;
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': cfg.brevoApiKey, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to }],
          subject,
          textContent: text,
          htmlContent: html || `<pre style="font-family:sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.message || `Brevo API error ${res.status}`;
        console.error(`[email:brevo] Failed to send to ${to}: ${msg}`);
        return { ok: false, error: msg };
      }
      console.log(`[email:brevo] Sent to ${to} | messageId: ${data.messageId}`);
      return { ok: true, messageId: data.messageId };
    } catch (err) {
      console.error(`[email:brevo] Failed to send to ${to}: ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  if (!transport) {
    console.log(
      `[email:fallback] SMTP not configured.\n` +
      `  To      : ${to}\n` +
      `  Subject : ${subject}` +
      (env.nodeEnv === 'production' ? '' : `\n  Body    :\n${text}`)
    );
    return { ok: false, fallback: true, error: 'SMTP credentials are not configured on the server.' };
  }

  const mailOptions = {
    from: cfg.smtpFrom,
    to,
    subject,
    text,
    html: html || `<pre style="font-family:sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`,
  };

  try {
    const info = await transport.sendMail(mailOptions);
    console.log(`[email] Sent to ${to} | messageId: ${info.messageId}`);
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[email] Failed to send to ${to}: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

export async function sendHtmlEmail(to, subject, html, text) {
  const plainText = text || html.replace(/<[^>]*>/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return sendEmail(to, subject, plainText, html);
}

export async function sendTestEmail(to) {
  const { cfg } = await getTransport();
  const subject = `${cfg.clinicName} — Test Email Delivery`;
  const text = `This is a test email from ${cfg.clinicName} Admin Settings.\n\nIf you received this, your SMTP configuration is working properly!`;
  const html = emailLayout({
    clinicName: cfg.clinicName,
    title: 'SMTP Email Delivery Verified',
    bodyHtml: `
      <p style="font-size:15px;color:#334155;line-height:1.6;">
        This test message confirms that <strong>${escapeHtml(cfg.clinicName)}</strong> can send patient OTP verification codes and appointment confirmation emails reliably.
      </p>
      <p style="font-size:13px;color:#64748b;margin-top:16px;">Sent at: ${escapeHtml(new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }))} PKT</p>
    `,
  });
  return sendEmail(to, subject, text, html);
}

// ── In-app notification ──────────────────────────────────────────────────────

export async function notify(userId, notificationType, message) {
  try {
    await Notification.create({ userId, notificationType, message });
  } catch (err) {
    console.error('[notify] failed to create notification:', err.message);
  }
}

// ── Email templates ──────────────────────────────────────────────────────────

export async function sendSignupOtpEmail(to, name, otp) {
  const { cfg } = await getTransport();
  const safeName = String(name || 'there').trim();
  const subject = `${otp} is your ${cfg.clinicName} verification code`;

  const text =
    `Hi ${safeName},\n\n` +
    `Your verification code to create your ${cfg.clinicName} patient account is:\n\n` +
    `  ${otp}\n\n` +
    `This code expires in 10 minutes. Do not share it with anyone.\n\n` +
    `If you did not try to sign up, you can safely ignore this email.\n\n` +
    `– ${cfg.clinicName} Team`;

  const html = emailLayout({
    clinicName: cfg.clinicName,
    title: 'Verify Your Email Address',
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;color:#334155;line-height:1.6;">
        Hi <strong>${escapeHtml(safeName)}</strong>,<br>
        Enter the 6-digit verification code below to complete your patient account registration:
      </p>
      <div style="background:#f0fdfa;border:2px dashed #177e89;border-radius:10px;padding:20px;text-align:center;margin:20px 0;">
        <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#0f766e;margin-bottom:6px;font-weight:700;">
          Email Verification Code
        </div>
        <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0f4c5c;font-family:monospace;">
          ${escapeHtml(otp)}
        </div>
        <div style="font-size:12px;color:#64748b;margin-top:8px;">
          Valid for 10 minutes
        </div>
      </div>
      <p style="margin:0;font-size:13px;color:#64748b;line-height:1.5;">
        If you did not request this account, please ignore this email.
      </p>
    `,
  });

  return sendEmail(to, subject, text, html);
}

export async function sendPasswordResetEmail(to, resetUrl) {
  const { cfg } = await getTransport();
  const subject = `Reset your ${cfg.clinicName} password`;

  const text =
    `Hello,\n\n` +
    `We received a request to reset the password for your ${cfg.clinicName} account.\n\n` +
    `Click the link below to set a new password (valid for 30 minutes):\n` +
    `${resetUrl}\n\n` +
    `If you did not request this, you can safely ignore this email — your password will not change.\n\n` +
    `– ${cfg.clinicName} Team`;

  const html = emailLayout({
    clinicName: cfg.clinicName,
    title: 'Reset Your Password',
    bodyHtml: `
      <p style="margin:0 0 20px;font-size:15px;color:#4b4b6b;line-height:1.6;">
        We received a request to reset the password for your account.
        Click the button below to create a new password. This link is valid for <strong>30 minutes</strong>.
      </p>
      <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
        <tr>
          <td style="border-radius:8px;background:#0f7a85;">
            <a href="${escapeHtml(resetUrl)}"
               style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">
              Reset Password
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 20px;font-size:13px;color:#888;line-height:1.5;">
        Or copy and paste this URL into your browser:<br>
        <a href="${escapeHtml(resetUrl)}" style="color:#0f7a85;word-break:break-all;">${escapeHtml(resetUrl)}</a>
      </p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
      <p style="margin:0;font-size:13px;color:#aaa;line-height:1.5;">
        If you did not request a password reset, no action is needed — your account remains secure.
      </p>
    `,
  });

  return sendEmail(to, subject, text, html);
}

export async function sendBookingConfirmationEmail({
  to,
  patientName,
  ticketNumber,
  sessionType,
  startTime,
  endTime,
  amount,
  currency = 'PKR',
  meetingLink,
  clinicAddress,
  consultantName,
  instructions,
}) {
  const { cfg } = await getTransport();
  const subject = `Booking Confirmed — Appointment #${ticketNumber}`;

  const dateStr = new Date(startTime).toLocaleString('en-PK', {
    weekday: 'long', year: 'numeric', month: 'long',
    day: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Karachi',
  });
  const durationMins = endTime ? Math.max(15, Math.round((new Date(endTime) - new Date(startTime)) / 60000)) : null;
  const resolvedAddress = clinicAddress || cfg.clinicAddress;
  const resolvedConsultant = consultantName || cfg.consultantName;

  const sessionLine =
    sessionType === 'online'
      ? `Online Video Consultation\nJoin Link: ${meetingLink || 'Will be shared shortly before your session'}\nInstruction: Please join 5 minutes before your scheduled appointment time.`
      : `In-Clinic Session\nClinic Address: ${resolvedAddress}`;

  const text =
    `Hi ${patientName},\n\n` +
    `Your consultation appointment is confirmed!\n\n` +
    `Appointment ID : ${ticketNumber}\n` +
    `Consultant     : ${resolvedConsultant}\n` +
    `Date & Time    : ${dateStr} PKT\n` +
    (durationMins ? `Duration       : ${durationMins} minutes\n` : '') +
    `\n${sessionLine}\n\n` +
    `Amount Paid    : ${currency} ${amount}\n\n` +
    (instructions ? `Note: ${instructions}\n\n` : '') +
    `– ${cfg.clinicName} Team`;

  const modeHtml =
    sessionType === 'online'
      ? `
        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:16px;margin:18px 0;">
          <strong style="color:#0369a1;display:block;margin-bottom:8px;">Online Video Consultation</strong>
          ${
            meetingLink
              ? `<p style="margin:0 0 12px;font-size:14px;color:#334155;">Join your private session using the link below 5 minutes before start time:</p>
                 <a href="${escapeHtml(meetingLink)}" style="display:inline-block;background:#0284c7;color:#fff;padding:11px 22px;border-radius:6px;text-decoration:none;font-weight:700;font-size:14px;">Join Video Room</a>
                 <p style="margin:10px 0 0;font-size:12px;color:#64748b;word-break:break-all;">${escapeHtml(meetingLink)}</p>`
              : `<p style="margin:0;font-size:14px;color:#334155;">Your private video meeting link will be sent to you via email/WhatsApp 15–20 minutes before your session.</p>`
          }
        </div>
      `
      : `
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:18px 0;">
          <strong style="color:#15803d;display:block;margin-bottom:6px;">In-Clinic Visit Details</strong>
          <p style="margin:0 0 10px;font-size:14px;color:#334155;">${escapeHtml(resolvedAddress)}</p>
          <a href="${escapeHtml(cfg.clinicMapUrl)}" style="display:inline-block;background:#15803d;color:#fff;padding:9px 18px;border-radius:6px;text-decoration:none;font-weight:700;font-size:13px;">Open in Google Maps</a>
        </div>
      `;

  const html = emailLayout({
    clinicName: cfg.clinicName,
    title: 'Appointment Confirmed!',
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;color:#334155;line-height:1.6;">
        Dear <strong>${escapeHtml(patientName)}</strong>,<br>
        Your consultation with <strong>${escapeHtml(resolvedConsultant)}</strong> has been verified and confirmed.
      </p>
      <table width="100%" cellpadding="8" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:14px;">
        <tr><td style="color:#64748b;width:40%;">Appointment ID</td><td style="font-weight:700;font-family:monospace;color:#0f4c5c;">${escapeHtml(ticketNumber)}</td></tr>
        <tr><td style="color:#64748b;">Date &amp; Time</td><td style="font-weight:700;">${escapeHtml(dateStr)} PKT</td></tr>
        ${durationMins ? `<tr><td style="color:#64748b;">Duration</td><td style="font-weight:700;">${durationMins} Minutes</td></tr>` : ''}
        <tr><td style="color:#64748b;">Mode</td><td style="font-weight:700;">${sessionType === 'online' ? 'Online Video Call' : 'In-Clinic Visit'}</td></tr>
        <tr><td style="color:#64748b;">Fee Paid</td><td style="font-weight:700;color:#059669;">${escapeHtml(currency)} ${escapeHtml(amount)}</td></tr>
      </table>
      ${modeHtml}
      ${instructions ? `<p style="font-size:13px;color:#475569;margin:12px 0;"><strong>Instructions:</strong> ${escapeHtml(instructions)}</p>` : ''}
      <p style="margin:16px 0 0;font-size:13px;color:#64748b;">
        You can view or track your appointment slip anytime at <a href="${escapeHtml(env.clientUrl)}" style="color:#0f7a85;">${escapeHtml(cfg.clinicName)}</a>.
      </p>
    `,
  });

  const result = await sendEmail(to, subject, text, html);

  if (cfg.sendAdminBookingCopy && cfg.notifyAdminEmail && cfg.notifyAdminEmail !== to) {
    await sendEmail(
      cfg.notifyAdminEmail,
      `[Admin Copy] Confirmed #${ticketNumber} — ${patientName}`,
      text,
      html
    );
  }

  return result;
}

export async function sendAppointmentUpdateEmail({
  to,
  patientName,
  ticketNumber,
  sessionType,
  startTime,
  meetingLink,
  status,
  note,
}) {
  const { cfg } = await getTransport();
  const dateStr = new Date(startTime).toLocaleString('en-PK', {
    weekday: 'long', year: 'numeric', month: 'long',
    day: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Karachi',
  });

  const isCancelled = status === 'cancelled_by_therapist' || status === 'expired';
  const subject = isCancelled
    ? `Appointment Update — #${ticketNumber}`
    : `Meeting Link & Session Details Updated — #${ticketNumber}`;

  const text = isCancelled
    ? `Hi ${patientName},\n\nYour appointment #${ticketNumber} scheduled for ${dateStr} PKT has been ${status === 'expired' ? 'marked expired' : 'cancelled by the clinic'}.\n${note ? `\nNote: ${note}\n` : ''}\nIf you already paid, a refund request has been opened.\n\n– ${cfg.clinicName}`
    : `Hi ${patientName},\n\nYour consultation session details for #${ticketNumber} (${dateStr} PKT) have been updated.\n${meetingLink ? `\nJoin Link: ${meetingLink}\n` : ''}${note ? `\nNote: ${note}\n` : ''}\n– ${cfg.clinicName}`;

  const html = emailLayout({
    clinicName: cfg.clinicName,
    title: isCancelled ? 'Appointment Status Update' : 'Session Link & Details Updated',
    bodyHtml: `
      <p style="font-size:15px;color:#334155;line-height:1.6;">
        Dear <strong>${escapeHtml(patientName)}</strong>,
      </p>
      ${
        isCancelled
          ? `<p style="font-size:15px;color:#334155;line-height:1.6;">
               Your appointment <strong>#${escapeHtml(ticketNumber)}</strong> scheduled for <strong>${escapeHtml(dateStr)} PKT</strong> could not be confirmed / was cancelled by the administration.
             </p>`
          : `<p style="font-size:15px;color:#334155;line-height:1.6;">
               Your ${sessionType === 'online' ? 'online consultation' : 'consultation'} details for appointment <strong>#${escapeHtml(ticketNumber)}</strong> (${escapeHtml(dateStr)} PKT) have been updated:
             </p>`
      }
      ${
        meetingLink && !isCancelled
          ? `<div style="margin:18px 0;text-align:center;">
               <a href="${escapeHtml(meetingLink)}" style="display:inline-block;background:#0284c7;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-weight:700;">Join Video Session</a>
               <p style="font-size:12px;color:#64748b;margin-top:8px;word-break:break-all;">${escapeHtml(meetingLink)}</p>
             </div>`
          : ''
      }
      ${note ? `<p style="font-size:14px;color:#475569;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">${escapeHtml(note)}</p>` : ''}
    `,
  });

  return sendEmail(to, subject, text, html);
}


const STATUS_EMAIL_COPY = {
  pending_payment: ['Booking received — payment pending', 'We have received your booking and reserved your time. Please complete the payment and upload your payment slip so the clinic can confirm your session.'],
  pending_review: ['Payment slip received — under review', 'We have received your payment slip. The clinic is verifying it and will confirm your session shortly.'],
  confirmed: ['Appointment confirmed', 'Your appointment is confirmed. We look forward to seeing you.'],
  completed: ['Session completed — thank you', 'Your session has been marked completed. Thank you for trusting us with your care.'],
  no_show: ['Session marked as missed', 'Your session was marked as missed (no-show). Please contact the clinic if this is a mistake or to rebook.'],
  cancelled_by_patient: ['Appointment cancelled', 'Your appointment has been cancelled as requested.'],
  cancelled_by_therapist: ['Appointment cancelled by clinic', 'Your appointment has been cancelled by the clinic. If you already paid, a refund request has been opened.'],
  expired: ['Booking expired', 'Your booking expired because payment was not completed in time. You can book again any time.'],
  payment_rejected: ['Payment slip could not be verified', 'We could not verify your payment slip. Please contact the clinic on WhatsApp so we can help you complete your booking.'],
  refunded: ['Refund processed', 'Your refund has been processed by the clinic.'],
};

/** Automatic status email to the patient at every step of the journey. */
export async function sendStatusEmail({ to, patientName, ticketNumber, startTime, status, note }) {
  if (!to) return { ok: false, error: 'Missing recipient.' };
  const [title, body] = STATUS_EMAIL_COPY[status] || ['Appointment status update', `Your appointment status is now: ${status}.`];
  const { cfg } = await getTransport();
  const dateStr = startTime ? new Date(startTime).toLocaleString('en-PK', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Karachi',
  }) : '';
  const text = `Assalam-o-Alaikum ${patientName || ''},\n\n${body}\n\nAppointment reference: ${ticketNumber || ''}${dateStr ? `\nSession time: ${dateStr} PKT` : ''}${note ? `\n\nNote: ${note}` : ''}\n\nYou can check your current status any time on our website using Track Status with your reference ID.\n\n– ${cfg.clinicName}`;
  const html = emailLayout({
    clinicName: cfg.clinicName,
    title,
    bodyHtml: `
      <p style="font-size:15px;color:#334155;line-height:1.6;">Assalam-o-Alaikum <strong>${escapeHtml(patientName || '')}</strong>,</p>
      <p style="font-size:15px;color:#334155;line-height:1.6;">${escapeHtml(body)}</p>
      <p style="font-size:14px;color:#475569;background:#f8f6f1;padding:12px;border-radius:8px;border:1px solid #e5e0d5;">
        Appointment reference: <strong>${escapeHtml(ticketNumber || '')}</strong>
        ${dateStr ? `<br/>Session time: <strong>${escapeHtml(dateStr)} PKT</strong>` : ''}
      </p>
      ${note ? `<p style="font-size:14px;color:#475569;">${escapeHtml(note)}</p>` : ''}
      <p style="font-size:13px;color:#64748b;">You can check your current status any time on our website using <strong>Track Status</strong> with your reference ID.</p>`,
  });
  return sendEmail(to, `${title} — ${ticketNumber || cfg.clinicName}`, text, html);
}
