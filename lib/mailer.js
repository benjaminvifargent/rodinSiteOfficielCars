const nodemailer = require('nodemailer');

let cachedTransporter = null;
let cachedTransportKey = '';

function isMailConfigured() {
  return Boolean(String(process.env.SMTP_HOST || '').trim());
}

function getMailConfigSummary() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const host = String(process.env.SMTP_HOST || '').trim();
  const from = String(
    process.env.MAIL_FROM || 'RODIN Cars <noreply@rodincars.com>'
  ).trim();
  const adminNotifyEmail = String(
    process.env.ADMIN_NOTIFY_EMAIL ||
      process.env.ADMIN_EMAIL ||
      'admin@rodincars.com'
  ).trim();
  const pressNotifyEmail = String(
    process.env.PRESS_NOTIFY_EMAIL ||
      process.env.ADMIN_NOTIFY_EMAIL ||
      'press@rodincars.com'
  ).trim();
  const careersNotifyEmail = String(
    process.env.CAREERS_NOTIFY_EMAIL ||
      process.env.ADMIN_NOTIFY_EMAIL ||
      'careers@rodinmotorsport.com'
  ).trim();
  const publicBaseUrl = String(
    process.env.PUBLIC_BASE_URL ||
      `http://localhost:${Number(process.env.PORT || 3000)}`
  )
    .trim()
    .replace(/\/+$/, '');

  return {
    configured: Boolean(host),
    host,
    port,
    secure,
    from,
    adminNotifyEmail,
    pressNotifyEmail,
    careersNotifyEmail,
    publicBaseUrl,
  };
}

function getTransporter() {
  const cfg = getMailConfigSummary();
  if (!cfg.configured) return null;

  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '');
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${user}:${pass.length}`;

  if (!cachedTransporter || cachedTransportKey !== key) {
    const transportOpts = {
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
    };
    if (user || pass) {
      transportOpts.auth = { user, pass };
    }
    cachedTransporter = nodemailer.createTransport(transportOpts);
    cachedTransportKey = key;
  }

  return cachedTransporter;
}

async function sendMail({ to, subject, html, replyTo, attachments }) {
  const cfg = getMailConfigSummary();
  const sentAt = new Date().toISOString();
  const recipient = String(to || '').trim();

  if (!recipient) {
    return {
      status: 'failed',
      to: recipient,
      subject,
      error: 'Destinataire manquant.',
      sentAt,
    };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return {
      status: 'simulated',
      to: recipient,
      subject,
      messageId: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sentAt,
    };
  }

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: recipient,
      subject,
      html,
      ...(replyTo ? { replyTo } : {}),
      ...(Array.isArray(attachments) && attachments.length > 0
        ? { attachments }
        : {}),
    });

    return {
      status: 'sent',
      to: recipient,
      subject,
      messageId: info.messageId || '',
      sentAt,
    };
  } catch (err) {
    console.warn(`Email delivery failed for ${recipient}:`, err.message);
    return {
      status: 'failed',
      to: recipient,
      subject,
      error: err.message,
      sentAt,
    };
  }
}

module.exports = {
  isMailConfigured,
  getMailConfigSummary,
  sendMail,
};
