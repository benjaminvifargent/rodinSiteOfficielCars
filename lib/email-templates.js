function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url, baseUrl = '') {
  const raw = String(url || '').trim();
  if (!raw) return '#';
  if (/^(https?:|mailto:|tel:|\/)/i.test(raw)) {
    if (raw.startsWith('/') && baseUrl) {
      return `${baseUrl.replace(/\/+$/, '')}${raw}`;
    }
    return raw;
  }
  if (/^javascript:/i.test(raw) || /^data:/i.test(raw)) {
    return '#';
  }
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}/${raw.replace(/^\/+/, '')}` : raw;
}

function resolveAssetUrl(url, baseUrl = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^(javascript|data):/i.test(raw)) return '';
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanPath = raw.replace(/^\/+/, '');
  return cleanBase ? `${cleanBase}/${cleanPath}` : `/${cleanPath}`;
}

function formatDateTime(iso) {
  try {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return String(iso || '');
  }
}

function formatReasonLabel(reason) {
  const map = {
    'general-interest': 'General Interest',
    'purchase-interest': 'Purchase Interest (Acquisition)',
    'marketing-communication-interest': 'Marketing / Communication',
    'recruitment-interest': 'Recruitment / Careers',
    media: 'Media (Accreditation & Track Tests)',
    'track-test': 'Media — Track Test Session',
    other: 'Other Inquiry',
  };
  return map[reason] || String(reason || 'General Inquiry');
}

function formatContactMode(mode) {
  const map = {
    email: 'Direct Email',
    phone: 'Phone',
    whatsapp: 'WhatsApp',
  };
  return map[mode] || String(mode || 'Direct Email');
}

function formatFullName(sub) {
  if (sub.fullName) return sub.fullName;
  const parts = [sub.title, sub.givenName, sub.lastName].filter(Boolean);
  return parts.join(' ').trim() || 'Applicant';
}

function formatPhone(sub) {
  if (!sub.phone) return '';
  return [sub.countryCode, sub.phone].filter(Boolean).join(' ').trim();
}

function wrapEmailDocument(title, bodyHtml, bgHex = '#0c0c0c') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;700;900&display=swap" rel="stylesheet" />
  <style>
    body { margin: 0; padding: 0; background-color: ${bgHex}; color: #f5f5f5; font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    a { color: inherit; }
    img { border: 0; outline: none; display: block; max-width: 100%; }
  </style>
</head>
<body style="margin:0;padding:36px 16px;background-color:${bgHex};color:#e5e5e5;font-family:'Montserrat',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  ${bodyHtml}
</body>
</html>`;
}

/* ==========================================================================
   1. CLIENT CONFIRMATION EMAIL — RODIN (Stitch b469e5646375405a825fd754bef59c51)
   ========================================================================== */
function renderClientContactEmail(submission, opts = {}) {
  const applicant = formatFullName(submission);
  const reasonLabel = formatReasonLabel(submission.reason);
  const modeLabel = formatContactMode(submission.contactMode);
  const phone = formatPhone(submission);
  const channelDetail = phone ? `${modeLabel} (${phone})` : modeLabel;
  const isCareers = submission.channel === 'careers';

  const careerRows = isCareers
    ? `
      <tr>
        <td style="padding:10px 12px 4px 0;vertical-align:top;width:50%;">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Department / Role</div>
          <div style="font-size:12px;color:#A28D5B;font-weight:600;">${escapeHtml(submission.role || 'Speculative')}</div>
        </td>
        <td style="padding:10px 0 4px 12px;vertical-align:top;width:50%;">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Portfolio / CV Link</div>
          <div style="font-size:12px;color:#ffffff;font-weight:500;">${escapeHtml(submission.portfolio || 'Not provided')}</div>
        </td>
      </tr>`
    : '';

  const noteText =
    submission.message || 'No additional message provided.';

  const attachmentsList = Array.isArray(submission.attachments) && submission.attachments.length > 0
    ? `<div style="margin-top:12px;font-size:11px;color:#a3a3a3;">Attached files: ${escapeHtml(submission.attachments.map((a) => a.filename).join(', '))}</div>`
    : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#131313;border:1px solid #262626;border-collapse:collapse;">
    <tr>
      <td style="background-color:#0a0a0a;padding:36px 32px;text-align:center;border-bottom:1px solid #262626;">
        <div style="font-size:24px;font-weight:900;letter-spacing:0.35em;color:#ffffff;text-transform:uppercase;margin-bottom:8px;">RODIN</div>
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.3em;color:#A28D5B;font-weight:500;">Automobile &amp; Track Engineering</div>
      </td>
    </tr>
    <tr>
      <td style="padding:40px 32px 24px;text-align:center;">
        <span style="display:inline-block;padding:6px 12px;background-color:#1a1917;border:1px solid rgba(162,141,91,0.35);color:#A28D5B;font-size:10px;text-transform:uppercase;letter-spacing:0.25em;font-weight:600;margin-bottom:20px;">Acknowledgment of Receipt</span>
        <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;font-weight:900;text-transform:uppercase;color:#ffffff;letter-spacing:0.05em;">Your Request Has Been Submitted</h1>
        <p style="margin:0 auto;max-width:500px;font-size:13px;line-height:1.65;color:#a3a3a3;">
          ${isCareers
            ? 'Thank you for your application to RODIN. Your profile has been received by our Engineering &amp; Talent team.'
            : 'Thank you for your interest in RODIN. Your file has been assigned for bespoke handling.'}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#181818;border:1px solid #262626;padding:24px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid #262626;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:#A28D5B;">
              Details of Your Inquiry <span style="float:right;color:#737373;font-weight:500;font-size:10px;">REF. ${escapeHtml(submission.reference)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Applicant</div>
              <div style="font-size:12px;color:#ffffff;font-weight:600;">${escapeHtml(applicant)}</div>
            </td>
            <td style="padding:14px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Nature of Inquiry</div>
              <div style="font-size:12px;color:#A28D5B;font-weight:600;text-transform:uppercase;">${escapeHtml(reasonLabel)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Preferred Contact Channel</div>
              <div style="font-size:12px;color:#ffffff;font-weight:500;">&#9679; ${escapeHtml(channelDetail)}</div>
            </td>
            <td style="padding:8px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Registered Email</div>
              <div style="font-size:12px;color:#ffffff;font-weight:500;">${escapeHtml(submission.email)}</div>
            </td>
          </tr>
          ${careerRows}
          <tr>
            <td colspan="2" style="padding:16px 0 0;border-top:1px solid #262626;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:6px;">Submitted Note</div>
              <div style="background-color:#111111;border-left:2px solid #A28D5B;padding:12px 14px;font-size:12px;color:#d4d4d4;font-style:italic;line-height:1.6;">
                &ldquo;${escapeHtml(noteText)}&rdquo;
              </div>
              ${attachmentsList}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 32px;font-size:12px;line-height:1.7;color:#a3a3a3;">
        <p style="margin:0 0 12px;">
          ${isCareers
            ? 'Our Motorsport Recruitment team will review your experience and qualifications and get back to you shortly.'
            : `A dedicated advisor from Atelier Rodin is personally reviewing your request. In accordance with your preference, you will be contacted via <strong style="color:#ffffff;">${escapeHtml(modeLabel)}</strong> within 24 business hours.`}
        </p>
        <p style="margin:0;">
          For any urgent matter or schedule modification, our direct concierge line remains accessible with your reference number <strong style="color:#ffffff;">${escapeHtml(submission.reference)}</strong>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#0e0e0e;padding:24px 32px;border-top:1px solid #262626;text-align:center;font-size:10px;color:#737373;line-height:1.6;">
        <div>Canterbury, New Zealand &bull; Farnham Campus, Surrey, UK</div>
        <div style="margin-top:8px;color:#525252;">This confidential message is sent to you following your request on rodincars.com. &copy; 2027 RODIN. All rights reserved.</div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Acknowledgment of Your Request', body, '#0c0c0c');
}

/* ==========================================================================
   2. INTERNAL TEAM NOTIFICATION EMAIL — RODIN (Stitch 9579fa60f9544db2aa69c641dabd47e5)
   ========================================================================== */
function renderAdminContactEmail(submission, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const applicant = formatFullName(submission);
  const reasonLabel = formatReasonLabel(submission.reason);
  const modeLabel = formatContactMode(submission.contactMode);
  const phone = formatPhone(submission);
  const waDigits = phone.replace(/[^0-9]/g, '');
  const isCareers = submission.channel === 'careers';

  const whatsappBtn = waDigits
    ? `<td style="padding-right:10px;">
         <a href="https://wa.me/${escapeHtml(waDigits)}" style="display:block;text-align:center;background-color:#25D366;color:#000000;font-weight:900;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;padding:12px 16px;text-decoration:none;">Open WhatsApp Conversation</a>
       </td>`
    : '';

  const adminUrl = sanitizeUrl('/press-admin.html', baseUrl);

  const careerExtras = isCareers
    ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #262626;font-size:11px;color:#d4d4d4;">
         <div><strong style="color:#A28D5B;">Department / Role:</strong> ${escapeHtml(submission.role || '—')}</div>
         ${submission.portfolio ? `<div style="margin-top:4px;"><strong style="color:#A28D5B;">Portfolio / CV:</strong> ${escapeHtml(submission.portfolio)}</div>` : ''}
         ${Array.isArray(submission.attachments) && submission.attachments.length > 0
           ? `<div style="margin-top:4px;"><strong style="color:#A28D5B;">Attachments:</strong> ${submission.attachments.map((a) => `<a href="${escapeHtml(resolveAssetUrl(a.url, baseUrl))}" style="color:#ffffff;text-decoration:underline;">${escapeHtml(a.filename)}</a>`).join(', ')}</div>`
           : ''}
       </div>`
    : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#111111;border:1px solid #262626;border-collapse:collapse;">
    <tr>
      <td style="background-color:#191919;padding:12px 24px;border-bottom:1px solid #262626;font-family:monospace;font-size:11px;color:#A28D5B;letter-spacing:0.14em;text-transform:uppercase;">
        RODIN INTERNAL ALERT &bull; ${escapeHtml(submission.reference)}
      </td>
    </tr>
    <tr>
      <td style="padding:26px 32px;background-color:#141414;border-bottom:1px solid #262626;">
        <div style="font-size:10px;text-transform:uppercase;font-family:monospace;letter-spacing:0.2em;color:#737373;margin-bottom:6px;">
          ${isCareers ? 'Rodin Motorsport Careers Notification' : 'Rodin Cars Internal Notification'}
        </div>
        <h1 style="margin:0;font-size:20px;font-weight:900;text-transform:uppercase;color:#ffffff;letter-spacing:0.04em;">
          ${isCareers ? 'New Speculative Application Received' : 'New Client Request Received'}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #262626;background-color:#161616;padding:20px;margin-bottom:20px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 10px;border-bottom:1px solid #262626;font-size:10px;text-transform:uppercase;font-family:monospace;color:#A28D5B;letter-spacing:0.2em;">
              APPLICANT IDENTITY
            </td>
          </tr>
          <tr>
            <td style="padding:12px 12px 6px 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;color:#737373;text-transform:uppercase;margin-bottom:3px;">Title &amp; Name</div>
              <div style="font-size:14px;color:#ffffff;font-weight:700;">${escapeHtml(applicant)}</div>
            </td>
            <td style="padding:12px 0 6px 12px;width:50%;vertical-align:top;">
              <div style="font-size:10px;color:#737373;text-transform:uppercase;margin-bottom:3px;">Stated Reason</div>
              <div style="font-size:13px;color:#A28D5B;font-weight:700;">${escapeHtml(reasonLabel)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:6px 12px 0 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;color:#737373;text-transform:uppercase;margin-bottom:3px;">Email</div>
              <a href="mailto:${escapeHtml(submission.email)}" style="font-size:12px;color:#d4d4d4;text-decoration:underline;">${escapeHtml(submission.email)}</a>
            </td>
            <td style="padding:6px 0 0 12px;width:50%;vertical-align:top;">
              <div style="font-size:10px;color:#737373;text-transform:uppercase;margin-bottom:3px;">Phone</div>
              <div style="font-size:12px;color:#d4d4d4;font-family:monospace;">${escapeHtml(phone || 'Not provided')}</div>
            </td>
          </tr>
          ${careerExtras ? `<tr><td colspan="2">${careerExtras}</td></tr>` : ''}
        </table>

        <div style="background-color:#1a1813;border:1px solid rgba(162,141,91,0.35);border-left:4px solid #A28D5B;padding:18px 20px;margin-bottom:20px;">
          <div style="margin-bottom:8px;">
            <span style="font-size:10px;text-transform:uppercase;font-family:monospace;letter-spacing:0.2em;color:#A28D5B;font-weight:700;">CLIENT'S PREFERRED CONTACT CHANNEL</span>
            <span style="float:right;background-color:#A28D5B;color:#000000;font-size:9px;font-family:monospace;font-weight:700;padding:2px 8px;text-transform:uppercase;letter-spacing:0.12em;">${escapeHtml(modeLabel.toUpperCase())}</span>
          </div>
          <p style="margin:0;font-size:12px;color:#d4d4d4;line-height:1.55;">
            The applicant has selected <strong style="color:#ffffff;">${escapeHtml(modeLabel)}</strong> as their preferred contact channel.
          </p>
        </div>

        <div style="border:1px solid #262626;background-color:#161616;padding:18px 20px;margin-bottom:20px;">
          <div style="font-size:10px;text-transform:uppercase;font-family:monospace;color:#a3a3a3;letter-spacing:0.2em;margin-bottom:10px;">PROSPECT MESSAGE</div>
          <div style="background-color:#0f0f0f;border:1px solid #262626;padding:14px;font-size:12px;color:#e5e5e5;font-family:monospace;line-height:1.6;">
            &ldquo;${escapeHtml(submission.message || 'No additional message provided.')}&rdquo;
          </div>
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#141414;border:1px solid #262626;padding:12px;margin-bottom:20px;font-size:10px;font-family:monospace;color:#a3a3a3;">
          <tr>
            <td style="width:33%;"><span style="color:#525252;display:block;">SOURCE:</span> ${escapeHtml(submission.source || 'Rodin Web Form')}</td>
            <td style="width:33%;"><span style="color:#525252;display:block;">REFERENCE:</span> ${escapeHtml(submission.reference)}</td>
            <td style="width:34%;"><span style="color:#525252;display:block;">TIMESTAMP:</span> ${escapeHtml(formatDateTime(submission.createdAt))}</td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            ${whatsappBtn}
            <td style="padding-right:10px;">
              <a href="mailto:${escapeHtml(submission.email)}?subject=${encodeURIComponent(`Re: RODIN Inquiry (${submission.reference})`)}" style="display:block;text-align:center;background-color:#A28D5B;color:#000000;font-weight:900;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;padding:12px 16px;text-decoration:none;">Reply by Email</a>
            </td>
            <td>
              <a href="${escapeHtml(adminUrl)}" style="display:block;text-align:center;background-color:#1c1b1b;border:1px solid #A28D5B;color:#dcc48d;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;padding:11px 16px;text-decoration:none;">Open RODIN Admin</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#0a0a0a;padding:14px 32px;border-top:1px solid #262626;font-size:10px;font-family:monospace;color:#737373;">
        RODIN DISPATCHER &bull; AUTOMATED CRM ALERT
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN Concierge Internal Alert — New Client Request', body, '#080808');
}

/* ==========================================================================
   3. CLIENT CONFIRMATION EMAIL — MEDIA & PRESS (Stitch 94ca2b69e5294544bea19dbc2bfaac92)
   ========================================================================== */
function renderClientMediaEmail(submission, opts = {}) {
  const applicant = formatFullName(submission);
  const phone = formatPhone(submission);
  const channelText = submission.circuit
    ? `Track Session: ${submission.circuit}`
    : `${formatContactMode(submission.contactMode)}${phone ? ` (${phone})` : ''}`;
  const publication = submission.publication ? `<div style="font-size:11px;color:#a3a3a3;margin-top:2px;">${escapeHtml(submission.publication)}</div>` : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#131313;border:1px solid #262626;border-collapse:collapse;">
    <tr>
      <td style="background-color:#0a0a0a;padding:36px 32px;text-align:center;border-bottom:1px solid #262626;">
        <div style="font-size:24px;font-weight:900;letter-spacing:0.35em;color:#ffffff;text-transform:uppercase;margin-bottom:8px;">RODIN</div>
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.3em;color:#A28D5B;font-weight:500;">Automobile &amp; Track Engineering</div>
      </td>
    </tr>
    <tr>
      <td style="padding:40px 32px 24px;text-align:center;">
        <span style="display:inline-block;padding:6px 12px;background-color:#1a1917;border:1px solid rgba(162,141,91,0.35);color:#A28D5B;font-size:10px;text-transform:uppercase;letter-spacing:0.25em;font-weight:600;margin-bottom:20px;">Acknowledgment // Press &amp; Media</span>
        <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;font-weight:900;text-transform:uppercase;color:#ffffff;letter-spacing:0.05em;">Your accreditation request has been submitted</h1>
        <p style="margin:0 auto;max-width:520px;font-size:13px;line-height:1.65;color:#a3a3a3;">
          We thank your editorial team for your interest in RODIN and the Rodin Motorsport program. Your file has been forwarded directly to the International Press &amp; Media Relations Office.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#181818;border:1px solid #262626;padding:24px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid #262626;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:#A28D5B;">
              Request Details <span style="float:right;color:#737373;font-size:10px;">REF. ${escapeHtml(submission.reference)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Applicant &amp; Editorial Team</div>
              <div style="font-size:12px;color:#ffffff;font-weight:600;">${escapeHtml(applicant)}</div>
              ${publication}
            </td>
            <td style="padding:14px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Nature of Request</div>
              <div style="font-size:12px;color:#A28D5B;font-weight:600;text-transform:uppercase;">${escapeHtml(formatReasonLabel(submission.reason))}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Preferred Contact / Track</div>
              <div style="font-size:12px;color:#ffffff;font-weight:500;">&#9679; ${escapeHtml(channelText)}</div>
            </td>
            <td style="padding:8px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:4px;">Registered Email</div>
              <div style="font-size:12px;color:#ffffff;font-weight:500;">${escapeHtml(submission.email || 'Via Press Portal')}</div>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding:16px 0 0;border-top:1px solid #262626;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#737373;margin-bottom:6px;">Request &amp; Submitted Note</div>
              <div style="background-color:#111111;border-left:2px solid #A28D5B;padding:12px 14px;font-size:12px;color:#d4d4d4;font-style:italic;line-height:1.6;">
                &ldquo;${escapeHtml(submission.message || (submission.circuit ? `Track test accreditation requested for ${submission.circuit}.` : 'Press kit & media accreditation request.'))}&rdquo;
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 32px;font-size:12px;line-height:1.7;color:#a3a3a3;">
        <p style="margin:0 0 12px;">
          Your dedicated press officer will review your accreditation and track test slot request within <strong style="color:#ffffff;">12 to 24 business hours</strong>.
        </p>
        <p style="margin:0;">
          For any urgent editorial deadline or interview request with our engineers and test drivers, our international press desk remains reachable at <strong style="color:#d4d4d4;">press@rodincars.com</strong>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#0e0e0e;padding:24px 32px;border-top:1px solid #262626;text-align:center;font-size:10px;color:#737373;line-height:1.6;">
        <div style="letter-spacing:0.25em;text-transform:uppercase;font-weight:900;color:#a3a3a3;margin-bottom:6px;">RODIN CARS &amp; MOTORSPORT</div>
        <div>International Press Office &bull; Farnham Campus, Surrey, UK &amp; Canterbury, New Zealand</div>
        <div style="margin-top:8px;color:#525252;">This confidential message is strictly intended for the identified recipient. Accreditations and documentation are subject to release embargo where applicable. &copy; 2027 RODIN. All rights reserved.</div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Acknowledgment of Your Press Request', body, '#0c0c0c');
}

/* ==========================================================================
   4. INTERNAL PRESS DESK NOTIFICATION EMAIL (SLA < 12h) (Stitch c76fd78d64d243d78a5ad36cd2803fd2)
   ========================================================================== */
function renderAdminMediaEmail(submission, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const applicant = formatFullName(submission);
  const phone = formatPhone(submission);
  const created = submission.createdAt ? new Date(submission.createdAt) : new Date();
  const slaDate = new Date(created.getTime() + 12 * 60 * 60 * 1000);
  const adminUrl = sanitizeUrl('/press-admin.html', baseUrl);

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:740px;margin:0 auto;background-color:#111111;border:1px solid #232323;border-collapse:collapse;">
    <tr>
      <td style="background-color:#0d0d0d;padding:12px 24px;border-bottom:1px solid #202020;font-family:monospace;font-size:11px;letter-spacing:0.15em;color:#888888;">
        RODIN PRESS DESK DISPATCHER <span style="float:right;color:#F87171;">SLA &lt; 12H PRIORITY</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #1c1c1c;background-color:#121212;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:top;">
              <div style="font-size:10px;letter-spacing:0.25em;color:#8e8e8e;text-transform:uppercase;font-weight:700;margin-bottom:6px;">
                INTERNAL NOTIFICATION // RODIN PRESS OFFICE
              </div>
              <h1 style="margin:0;font-size:24px;color:#ffffff;font-weight:900;text-transform:uppercase;letter-spacing:-0.01em;">
                NEW PRESS &amp; TEST DRIVE REQUEST
              </h1>
            </td>
            <td style="vertical-align:middle;text-align:right;">
              <span style="display:inline-block;background-color:rgba(162,141,91,0.14);border:1px solid rgba(162,141,91,0.4);color:#A28D5B;padding:6px 12px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">
                MEDIA &amp; ACCREDITATION
              </span>
            </td>
          </tr>
        </table>
        <p style="margin:12px 0 0;font-size:12px;color:#8a8a8a;line-height:1.5;">
          File automatically assigned to the Press &amp; Public Relations Office. Embargo validation and high-resolution access delivery SLA: <strong style="color:#F87171;">&lt; 12 hours</strong>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#161616;border:1px solid #252525;padding:22px;margin-bottom:20px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid #232323;font-size:10px;letter-spacing:0.2em;font-weight:700;color:#A28D5B;text-transform:uppercase;">
              JOURNALIST &amp; MEDIA IDENTITY
              <span style="float:right;font-family:monospace;font-size:11px;color:#888888;">REF. ${escapeHtml(submission.reference)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 16px 8px 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#666666;font-weight:700;margin-bottom:4px;">JOURNALIST &amp; TITLE</div>
              <div style="font-size:15px;color:#ffffff;font-weight:700;">${escapeHtml(applicant)}</div>
            </td>
            <td style="padding:14px 0 8px 16px;width:50%;vertical-align:top;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#666666;font-weight:700;margin-bottom:4px;">EDITORIAL OFFICE // MEDIA</div>
              <div style="font-size:15px;color:#ffffff;font-weight:700;">${escapeHtml(submission.publication || 'Accredited Press Inquiry')}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 16px 0 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#666666;font-weight:700;margin-bottom:4px;">DIRECT CONTACT EMAIL</div>
              <a href="mailto:${escapeHtml(submission.email || '')}" style="font-size:12px;color:#ffffff;text-decoration:underline;font-family:monospace;">${escapeHtml(submission.email || 'Not provided')}</a>
            </td>
            <td style="padding:8px 0 0 16px;width:50%;vertical-align:top;">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#666666;font-weight:700;margin-bottom:4px;">PHONE / CHANNEL</div>
              <div style="font-size:12px;color:#ffffff;font-family:monospace;">${escapeHtml(phone || formatContactMode(submission.contactMode))}</div>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#141414;border:1px solid #2a261c;padding:22px;margin-bottom:20px;border-collapse:collapse;">
          <tr>
            <td colspan="3" style="padding:0 0 12px;border-bottom:1px solid #242017;font-size:10px;letter-spacing:0.2em;font-weight:700;color:#A28D5B;text-transform:uppercase;">
              EDITORIAL SUBJECT &amp; REQUIRED SERVICES
              <span style="float:right;background-color:rgba(162,141,91,0.16);color:#A28D5B;padding:2px 8px;font-size:10px;">${escapeHtml(submission.circuit ? 'TRACK TEST + PRESS' : 'MEDIA ACCREDITATION')}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 8px 12px 0;width:33%;vertical-align:top;">
              <div style="background-color:#181818;border:1px solid #262626;padding:12px;">
                <div style="font-size:9px;text-transform:uppercase;color:#777777;font-weight:700;margin-bottom:4px;">MEDIA LIBRARY ACCESS</div>
                <div style="font-size:12px;color:#ffffff;font-weight:700;">4K / 8K Master Pack</div>
                <div style="font-size:10px;color:#A28D5B;font-family:monospace;margin-top:4px;">Royalty-free</div>
              </div>
            </td>
            <td style="padding:14px 4px 12px;width:33%;vertical-align:top;">
              <div style="background-color:#181818;border:1px solid #262626;padding:12px;">
                <div style="font-size:9px;text-transform:uppercase;color:#777777;font-weight:700;margin-bottom:4px;">PRESS KIT / MODEL</div>
                <div style="font-size:12px;color:#ffffff;font-weight:700;">${escapeHtml(submission.modelId || 'SC410 / FZERO')}</div>
                <div style="font-size:10px;color:#34d399;font-family:monospace;margin-top:4px;">Under embargo</div>
              </div>
            </td>
            <td style="padding:14px 0 12px 8px;width:34%;vertical-align:top;">
              <div style="background-color:#181818;border:1px solid #262626;padding:12px;">
                <div style="font-size:9px;text-transform:uppercase;color:#777777;font-weight:700;margin-bottom:4px;">CIRCUIT / TRACK SLOT</div>
                <div style="font-size:12px;color:#ffffff;font-weight:700;">${escapeHtml(submission.circuit || 'On Request')}</div>
                <div style="font-size:10px;color:#fcd34d;font-family:monospace;margin-top:4px;">Press Desk Review</div>
              </div>
            </td>
          </tr>
          <tr>
            <td colspan="3" style="padding-top:4px;">
              <div style="background-color:#0f0f0f;border-left:2px solid #A28D5B;padding:14px;">
                <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.14em;color:#777777;font-weight:700;margin-bottom:6px;">NOTE SUBMITTED BY THE JOURNALIST:</div>
                <div style="font-size:12px;color:#d1d1d1;font-style:italic;line-height:1.6;">
                  &ldquo;${escapeHtml(submission.message || 'Accreditation & press resources request.')}&rdquo;
                </div>
              </div>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#131313;border:1px solid #202020;padding:14px;margin-bottom:20px;font-size:11px;font-family:monospace;color:#777777;">
          <tr>
            <td style="width:33%;"><span style="display:block;font-size:9px;color:#555555;">SOURCE</span><span style="color:#ffffff;">${escapeHtml(submission.source || 'Rodin Press Form')}</span></td>
            <td style="width:33%;"><span style="display:block;font-size:9px;color:#555555;">SUBMISSION</span><span style="color:#ffffff;">${escapeHtml(formatDateTime(created.toISOString()))}</span></td>
            <td style="width:34%;"><span style="display:block;font-size:9px;color:#555555;">SLA EXPIRATION</span><span style="color:#F87171;font-weight:700;">${escapeHtml(formatDateTime(slaDate.toISOString()))} (&lt;12H)</span></td>
          </tr>
        </table>

        <div style="text-align:center;">
          <a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:13px 28px;background-color:#A28D5B;color:#000000;font-weight:900;font-size:11px;text-transform:uppercase;letter-spacing:0.18em;text-decoration:none;">
            GÉRER &amp; ENVOYER UNE CLÉ TOKEN DANS L'ADMIN &rarr;
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background-color:#0b0b0b;padding:16px 32px;border-top:1px solid #1a1a1a;font-size:10px;color:#555555;font-family:monospace;">
        RODIN CARS &amp; MOTORSPORT &mdash; INTERNATIONAL MEDIA DISPATCHER
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('Internal Email Notification — RODIN Press Desk (SLA < 12H)', body, '#080808');
}

/* ==========================================================================
   5. ACCÈS CONFIDENTIELS & CLÉS TOKEN SOUS EMBARGO (Stitch 8c1ba7f346504938938b8192e74e12ab)
   ========================================================================== */
function renderPressTokenEmail(payload, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const recipientName = payload.recipientName || 'Cher Confrère';
  const recipientEmail = payload.recipientEmail || '';
  const tokenCode = payload.tokenCode || '';
  const scopeLabel = payload.scopeLabel || 'Full Master 8K + Dossiers Presse';
  const validity = payload.validity || '72 heures';
  const portalUrl = sanitizeUrl(payload.portalUrl || '/log-press.html', baseUrl);

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:0 auto;background-color:#0B0B0B;border:1px solid rgba(255,255,255,0.08);border-collapse:collapse;">
    <tr>
      <td style="background-color:#0F0F0F;border-bottom:1px solid rgba(255,255,255,0.08);padding:12px 24px;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:#A28D5B;">
        EMBARGOED PRESS CREDENTIALS &bull; RODIN CARS
      </td>
    </tr>
    <tr>
      <td style="padding:36px 32px 24px;">
        <div style="text-align:center;margin-bottom:28px;">
          <div style="font-size:26px;font-weight:900;letter-spacing:0.45em;color:#ffffff;text-transform:uppercase;">RODIN</div>
          <div style="font-size:9px;letter-spacing:0.3em;text-transform:uppercase;color:#a3a3a3;margin-top:6px;">AUTOMOBILE &amp; TRACK ENGINEERING</div>
        </div>

        <div style="text-align:center;margin-bottom:20px;">
          <span style="display:inline-block;padding:6px 14px;border:1px solid rgba(162,141,91,0.35);background-color:#16140E;color:#A28D5B;font-size:10px;letter-spacing:0.2em;font-weight:700;text-transform:uppercase;">
            PROTOCOLE D’ACCRÉDITATION PRESSE // JETON D’ACCÈS
          </span>
        </div>

        <div style="text-align:center;margin-bottom:26px;">
          <h1 style="margin:0;font-size:26px;font-weight:900;text-transform:uppercase;letter-spacing:-0.01em;color:#ffffff;line-height:1.2;">
            VOS ACCÈS CONFIDENTIELS<br />
            <span style="color:#A28D5B;">&amp; TOKENS</span>
          </h1>
          <p style="margin:14px auto 0;max-width:520px;font-size:13px;color:#d4d4d4;line-height:1.6;">
            ${escapeHtml(recipientName)}, suite à la validation de votre démarche auprès du Bureau de Presse RODIN, vos accréditations directes et votre clé d'accès ont été générées avec succès.
          </p>
        </div>

        <div style="background-color:#14120D;border-left:2px solid #A28D5B;padding:16px;margin-bottom:26px;font-size:11px;line-height:1.6;color:#d4d4d4;">
          <strong style="color:#ffffff;text-transform:uppercase;letter-spacing:0.08em;">CLAUSE D’ENGAGEMENT ET RESPONSABILITÉ ÉDITORIALE :</strong>
          Les données techniques, photographies master 8K et documents d'essais sont strictement sous réserve. Toute diffusion, reproduction publique ou partage de ces identifiants avant l'heure légale d'embargo entraîne la révocation immédiate et sans préavis de l'accréditation.
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#121212;border:1px solid rgba(255,255,255,0.08);padding:24px;margin-bottom:28px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 14px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:11px;letter-spacing:0.2em;font-weight:700;text-transform:uppercase;color:#ffffff;">
              &#9632; IDENTIFIANTS SÉCURISÉS &amp; CLÉ TOKEN
            </td>
          </tr>
          <tr>
            <td style="padding:16px 8px 16px 0;width:50%;vertical-align:top;">
              <div style="background-color:#181818;border:1px solid #262626;padding:14px;">
                <div style="font-size:9px;letter-spacing:0.18em;text-transform:uppercase;color:#a3a3a3;margin-bottom:4px;">Identifiant Média / Login</div>
                <div style="font-size:13px;font-weight:600;color:#ffffff;font-family:monospace;word-break:break-all;">${escapeHtml(recipientEmail)}</div>
              </div>
            </td>
            <td style="padding:16px 0 16px 8px;width:50%;vertical-align:top;">
              <div style="background-color:#181818;border:1px solid #262626;padding:14px;">
                <div style="font-size:9px;letter-spacing:0.18em;text-transform:uppercase;color:#a3a3a3;margin-bottom:4px;">Périmètre Accrédité</div>
                <div style="font-size:13px;font-weight:700;color:#A28D5B;text-transform:uppercase;">${escapeHtml(scopeLabel)}</div>
              </div>
            </td>
          </tr>
          <tr>
            <td colspan="2">
              <div style="background-color:#0A0A0A;border:1px solid rgba(162,141,91,0.35);padding:18px;">
                <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#e5e5e5;font-weight:700;margin-bottom:10px;">
                  CLÉ D'ACCRÉDITATION PRESSE (TOKEN)
                  <span style="float:right;color:#E5484D;font-family:monospace;font-size:9px;">SOUS EMBARGO</span>
                </div>
                <div style="background-color:#141414;border:1px solid #404040;padding:14px 16px;font-size:16px;font-weight:700;font-family:monospace;letter-spacing:0.15em;color:#ffffff;text-align:center;">
                  ${escapeHtml(tokenCode)}
                </div>
                <div style="margin-top:10px;font-size:10px;color:#a3a3a3;">
                  Validité : <strong style="color:#ffffff;font-family:monospace;">${escapeHtml(validity)}</strong>
                  <span style="float:right;">Protocole : <strong style="color:#ffffff;font-family:monospace;">TLS 1.3</strong></span>
                </div>
              </div>
            </td>
          </tr>
        </table>

        <div style="text-align:center;margin-bottom:28px;">
          <a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:16px 34px;background-color:#A28D5B;color:#000000;font-weight:900;font-size:12px;text-transform:uppercase;letter-spacing:0.22em;text-decoration:none;">
            ACCÉDER AU PORTAIL PRESSE AVEC LE TOKEN &rarr;
          </a>
          <div style="font-size:10px;color:#a3a3a3;letter-spacing:0.12em;text-transform:uppercase;margin-top:10px;">
            Saisissez votre email ci-dessus et la clé token sur la page de connexion
          </div>
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#121212;border:1px solid rgba(255,255,255,0.08);padding:18px;font-size:12px;">
          <tr>
            <td style="vertical-align:middle;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.2em;color:#a3a3a3;font-weight:700;margin-bottom:4px;">ATTACHÉ DE PRESSE RÉFÉRENT</div>
              <div style="color:#ffffff;font-weight:700;font-size:13px;">Bureau de Presse Rodin Cars &amp; Motorsport</div>
              <div style="color:#a3a3a3;font-size:11px;margin-top:2px;">Ligne directe réservée : +33 1 42 68 55 00</div>
            </td>
            <td style="vertical-align:middle;text-align:right;">
              <span style="display:inline-block;padding:6px 10px;background-color:#171717;border:1px solid #404040;color:#A28D5B;font-size:10px;font-family:monospace;font-weight:700;">press@rodincars.com</span>
              <div style="font-size:10px;color:#a3a3a3;margin-top:4px;">Permanence desk presse 7j/7</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#0A0A0A;border-top:1px solid rgba(255,255,255,0.08);padding:26px 32px;text-align:center;font-size:10px;color:#a3a3a3;line-height:1.6;">
        <div style="color:#ffffff;font-weight:700;letter-spacing:0.28em;font-size:11px;text-transform:uppercase;margin-bottom:6px;">RODIN CARS &amp; MOTORSPORT</div>
        <div style="margin-bottom:8px;">Bureau de Presse International &bull; Farnham Campus, Surrey, UK &amp; Canterbury, New Zealand</div>
        <div style="font-size:9px;color:#737373;max-width:460px;margin:0 auto;">
          Ce message ainsi que les jetons transmis sont strictement confidentiels et soumis aux accords d'embargo éditorial. Tout transfert non autorisé est prohibé. &copy; 2027 RODIN. Tous droits réservés.
        </div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Accès Confidentiels & Clé Token Presse Sous Embargo', body, '#050505');
}

/* ==========================================================================
   6. NEWSLETTER — RODIN CHRONICLES (Stitch da529657209548768ef9b454eef07d87)
   ========================================================================== */
function getDefaultNewsletterContent() {
  return {
    editionLabel: 'RODIN CHRONICLES — EDITION NO. 01',
    brandDescriptor: 'Automobile & Track Engineering',
    hero: {
      enabled: true,
      image: 'assets/images/hero-gt2-gold.png',
      badge: 'Secret Revelation • Rodin Sanctuary',
      title: 'Shadow and Matter',
      body: 'In the sanctuary of the Atelier, the next generation of automotive sculpture takes shape away from prying eyes. An uncompromising fusion of noble alloys, hand-woven composites, and aerodynamics sculpted by pure wind.',
      ctaLabel: 'Discover the prologue',
      ctaUrl: '/',
    },
    duality: {
      enabled: true,
      eyebrow: 'Bi-Polar Architecture',
      title: 'The Rodin Duality: Road vs Track',
      road: {
        image: 'assets/images/sc410-road-champagne.webp',
        title: 'SC410 //',
        accent: 'Sculptural Elegance',
        subtitle: 'Grand Touring Homologation',
        body: 'Designed for the endless asphalt of alpine passes. The satin gold silhouette conceals a high-pressure autoclaved full-carbon monocoque, offering timeless grace without yielding a single gram to inertia.',
        specLeft: 'ENGINE: V10 4.0L NA',
        specRight: 'WEIGHT: 840 KG',
      },
      track: {
        image: 'assets/images/sc410-race-carbone.webp',
        title: 'SC410 GT2 //',
        accent: 'The Obsession with the Stopwatch',
        subtitle: 'Pure Track Specification',
        body: 'A downforce monster delivering up to 4,000 kg of dynamic load. Bare exposed-fiber chassis, magnesium-gold forged wheels fitted with Pirelli Competition slick tires. Zero filter, zero compromise.',
        specLeft: 'DOWNFORCE: 4000 KG',
        specRight: 'V-MAX: > 360 KM/H',
      },
      ctaLabel: 'Configure Your Livery',
      ctaUrl: '/configurateur/',
    },
    craft: {
      enabled: true,
      image: 'assets/images/design-render-champagne.webp',
      captionLeft: 'Macro // 5-Axis Machining',
      captionRight: 'Gold Alloy & 3K Carbon',
      eyebrow: 'High Metallurgy & Precision',
      title: 'The Rodin Seal: Craftsmanship in Titanium and Gold',
      body1: 'Each Rodin monogram is sculpted from a solid block of titanium-gold alloy on our proprietary five-axis machining centers, before being hand-polished and brushed according to the centuries-old rules of Swiss haute horlogerie.',
      body2: "A centerpiece personalized with the client's chassis number, anchored to the thousandth of a millimeter on the continuous-fiber cockpit.",
      ctaLabel: 'Advanced materials study →',
      ctaUrl: '/story.html',
    },
    invitation: {
      enabled: true,
      badge: 'Private Session By Invitation Only',
      title: 'Exclusive Testing at the Private Rodin Circuit',
      dates: 'December 12 — 14, 2026',
      location: 'Rodin Proving Grounds, Surrey & Dunsfold Aerodrome',
      body: 'Confidential access to the private pit lane, individual telemetry debriefing with our Formula 1 engineers, and timed night sessions. Private hospitality hangar reserved for buyers.',
      ctaLabel: 'Reserve Your Slot',
      ctaUrl: '/contact.html',
      note: 'Strictly limited to 12 crews • Dedicated VIP accompaniment',
    },
    footerNote:
      'This highly confidential message is intended exclusively for accredited members of the Rodin Circle. Any unauthorized reproduction of our protected industrial designs and models is prohibited.',
  };
}

function mergeNewsletterContent(raw) {
  const def = getDefaultNewsletterContent();
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    editionLabel: c.editionLabel ?? def.editionLabel,
    brandDescriptor: c.brandDescriptor ?? def.brandDescriptor,
    hero: { ...def.hero, ...(c.hero || {}) },
    duality: {
      ...def.duality,
      ...(c.duality || {}),
      road: { ...def.duality.road, ...(c.duality?.road || {}) },
      track: { ...def.duality.track, ...(c.duality?.track || {}) },
    },
    craft: { ...def.craft, ...(c.craft || {}) },
    invitation: { ...def.invitation, ...(c.invitation || {}) },
    footerNote: c.footerNote ?? def.footerNote,
  };
}

function renderNewsletterEmail(newsletter, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const c = mergeNewsletterContent(newsletter?.content);
  const viewOnlineUrl = sanitizeUrl(
    opts.viewOnlineUrl || (newsletter?.id ? `/api/newsletter/view/${encodeURIComponent(newsletter.id)}` : '#'),
    baseUrl
  );
  const unsubscribeUrl = sanitizeUrl(opts.unsubscribeUrl || '#', baseUrl);
  const prefsUrl = sanitizeUrl('/contact.html', baseUrl);

  const heroImg = resolveAssetUrl(c.hero.image, baseUrl);
  const roadImg = resolveAssetUrl(c.duality.road.image, baseUrl);
  const trackImg = resolveAssetUrl(c.duality.track.image, baseUrl);
  const craftImg = resolveAssetUrl(c.craft.image, baseUrl);

  const heroSection = c.hero.enabled !== false
    ? `
    <tr>
      <td style="background-color:#000000;padding:0;">
        ${heroImg ? `<img src="${escapeHtml(heroImg)}" alt="${escapeHtml(c.hero.title)}" width="700" style="width:100%;height:auto;max-height:420px;object-fit:cover;display:block;" />` : ''}
      </td>
    </tr>
    <tr>
      <td style="padding:28px 36px 40px;background-color:#070707;border-bottom:1px solid #181818;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.28em;color:#A28D5B;margin-bottom:10px;">
          &#9632; ${escapeHtml(c.hero.badge)}
        </div>
        <h2 style="margin:0 0 14px;font-size:26px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#ffffff;line-height:1.2;">
          ${escapeHtml(c.hero.title)}
        </h2>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.7;color:#A0A0A0;max-width:560px;">
          ${escapeHtml(c.hero.body)}
        </p>
        ${c.hero.ctaLabel ? `<a href="${escapeHtml(sanitizeUrl(c.hero.ctaUrl, baseUrl))}" style="display:inline-block;font-size:11px;font-weight:900;letter-spacing:0.22em;text-transform:uppercase;color:#A28D5B;text-decoration:none;border-bottom:1px solid rgba(162,141,91,0.5);padding-bottom:4px;">${escapeHtml(c.hero.ctaLabel)} &rarr;</a>` : ''}
      </td>
    </tr>`
    : '';

  const dualitySection = c.duality.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#070707;border-bottom:1px solid #181818;">
        <div style="text-align:center;margin-bottom:32px;">
          <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.3em;color:#888888;margin-bottom:8px;">${escapeHtml(c.duality.eyebrow)}</div>
          <h2 style="margin:0;font-size:21px;font-weight:900;text-transform:uppercase;letter-spacing:0.14em;color:#ffffff;">${escapeHtml(c.duality.title)}</h2>
          <div style="width:48px;height:1px;background-color:#A28D5B;margin:12px auto 0;"></div>
        </div>

        <!-- Road Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #181818;background-color:#0B0B0B;padding:20px;margin-bottom:24px;border-collapse:collapse;">
          <tr>
            <td>
              ${roadImg ? `<img src="${escapeHtml(roadImg)}" alt="${escapeHtml(c.duality.road.title)}" width="600" style="width:100%;height:auto;border:1px solid #141414;margin-bottom:16px;" />` : ''}
              <div style="margin-bottom:8px;">
                <span style="font-size:16px;font-weight:900;text-transform:uppercase;letter-spacing:0.06em;color:#ffffff;">
                  ${escapeHtml(c.duality.road.title)} <span style="color:#A28D5B;">${escapeHtml(c.duality.road.accent)}</span>
                </span>
                <div style="font-size:10px;letter-spacing:0.2em;color:#737373;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.duality.road.subtitle)}</div>
              </div>
              <p style="margin:0 0 14px;font-size:13px;color:#8F8F8F;line-height:1.65;">${escapeHtml(c.duality.road.body)}</p>
              <div style="padding-top:10px;border-top:1px solid #161616;font-size:11px;font-family:monospace;color:#888888;">
                <span>${escapeHtml(c.duality.road.specLeft)}</span>
                <span style="float:right;">${escapeHtml(c.duality.road.specRight)}</span>
              </div>
            </td>
          </tr>
        </table>

        <!-- Track Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #181818;background-color:#0B0B0B;padding:20px;margin-bottom:28px;border-collapse:collapse;">
          <tr>
            <td>
              ${trackImg ? `<img src="${escapeHtml(trackImg)}" alt="${escapeHtml(c.duality.track.title)}" width="600" style="width:100%;height:auto;border:1px solid #141414;margin-bottom:16px;" />` : ''}
              <div style="margin-bottom:8px;">
                <span style="font-size:16px;font-weight:900;text-transform:uppercase;letter-spacing:0.06em;color:#ffffff;">
                  ${escapeHtml(c.duality.track.title)} <span style="color:#A28D5B;">${escapeHtml(c.duality.track.accent)}</span>
                </span>
                <div style="font-size:10px;letter-spacing:0.2em;color:#737373;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.duality.track.subtitle)}</div>
              </div>
              <p style="margin:0 0 14px;font-size:13px;color:#8F8F8F;line-height:1.65;">${escapeHtml(c.duality.track.body)}</p>
              <div style="padding-top:10px;border-top:1px solid #161616;font-size:11px;font-family:monospace;color:#888888;">
                <span>${escapeHtml(c.duality.track.specLeft)}</span>
                <span style="float:right;">${escapeHtml(c.duality.track.specRight)}</span>
              </div>
            </td>
          </tr>
        </table>

        ${c.duality.ctaLabel ? `
        <div style="text-align:center;">
          <a href="${escapeHtml(sanitizeUrl(c.duality.ctaUrl, baseUrl))}" style="display:inline-block;padding:14px 34px;border:1px solid #A28D5B;color:#A28D5B;font-weight:900;font-size:11px;text-transform:uppercase;letter-spacing:0.28em;text-decoration:none;">
            ${escapeHtml(c.duality.ctaLabel)}
          </a>
        </div>` : ''}
      </td>
    </tr>`
    : '';

  const craftSection = c.craft.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#090909;border-bottom:1px solid #181818;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="width:48%;vertical-align:top;padding-right:16px;">
              <div style="border:1px solid #222222;background-color:#000000;padding:8px;">
                ${craftImg ? `<img src="${escapeHtml(craftImg)}" alt="${escapeHtml(c.craft.title)}" width="300" style="width:100%;height:auto;" />` : ''}
                <div style="padding:10px 4px 4px;font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:0.12em;">
                  <span>${escapeHtml(c.craft.captionLeft)}</span>
                  <span style="float:right;">${escapeHtml(c.craft.captionRight)}</span>
                </div>
              </div>
            </td>
            <td style="width:52%;vertical-align:top;padding-left:16px;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.28em;color:#A28D5B;font-weight:700;margin-bottom:8px;">${escapeHtml(c.craft.eyebrow)}</div>
              <h2 style="margin:0 0 12px;font-size:19px;font-weight:900;text-transform:uppercase;letter-spacing:0.1em;color:#ffffff;line-height:1.3;">${escapeHtml(c.craft.title)}</h2>
              <p style="margin:0 0 10px;font-size:12px;color:#999999;line-height:1.65;">${escapeHtml(c.craft.body1)}</p>
              <p style="margin:0 0 14px;font-size:12px;color:#7A7A7A;line-height:1.65;">${escapeHtml(c.craft.body2)}</p>
              ${c.craft.ctaLabel ? `<a href="${escapeHtml(sanitizeUrl(c.craft.ctaUrl, baseUrl))}" style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#ffffff;text-decoration:none;border-bottom:1px solid #ffffff;padding-bottom:2px;">${escapeHtml(c.craft.ctaLabel)}</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>`
    : '';

  const invitationSection = c.invitation.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#070707;">
        <div style="border:1px solid #262626;background-color:#0E0E0E;padding:34px 26px;text-align:center;">
          <div style="display:inline-block;padding:6px 14px;background-color:#1A1813;border:1px solid rgba(162,141,91,0.35);margin-bottom:20px;font-size:9px;text-transform:uppercase;letter-spacing:0.28em;color:#A28D5B;font-weight:700;">
            ${escapeHtml(c.invitation.badge)}
          </div>
          <h2 style="margin:0 0 16px;font-size:21px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#ffffff;">
            ${escapeHtml(c.invitation.title)}
          </h2>
          <div style="margin:18px auto;padding:16px 0;border-top:1px solid #1C1C1C;border-bottom:1px solid #1C1C1C;max-width:420px;">
            <div style="font-size:13px;font-weight:700;letter-spacing:0.2em;color:#CCCCCC;text-transform:uppercase;">${escapeHtml(c.invitation.dates)}</div>
            <div style="font-size:11px;letter-spacing:0.14em;color:#7A7A7A;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.invitation.location)}</div>
          </div>
          <p style="margin:0 auto 24px;max-width:480px;font-size:12px;color:#919191;line-height:1.7;">
            ${escapeHtml(c.invitation.body)}
          </p>
          ${c.invitation.ctaLabel ? `
          <div>
            <a href="${escapeHtml(sanitizeUrl(c.invitation.ctaUrl, baseUrl))}" style="display:inline-block;padding:15px 32px;background-color:#A28D5B;color:#000000;font-weight:900;font-size:11px;text-transform:uppercase;letter-spacing:0.28em;text-decoration:none;">
              ${escapeHtml(c.invitation.ctaLabel)}
            </a>
          </div>` : ''}
          <div style="font-size:9px;color:#666666;text-transform:uppercase;letter-spacing:0.14em;margin-top:14px;">
            ${escapeHtml(c.invitation.note)}
          </div>
        </div>
      </td>
    </tr>`
    : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:700px;margin:0 auto;background-color:#070707;border:1px solid #181818;border-collapse:collapse;">
    <tr>
      <td style="border-bottom:1px solid #141414;background-color:#050505;padding:14px 24px;font-size:10px;text-transform:uppercase;letter-spacing:0.2em;color:#737373;">
        <span>&#9679; ${escapeHtml(c.editionLabel)}</span>
        <a href="${escapeHtml(viewOnlineUrl)}" style="float:right;color:#A28D5B;text-decoration:none;">View online version &#8599;</a>
      </td>
    </tr>
    <tr>
      <td style="padding:38px 24px 30px;text-align:center;background-color:#080808;">
        <h1 style="margin:0 0 10px;font-size:32px;font-weight:900;letter-spacing:0.32em;color:#ffffff;text-transform:uppercase;">RODIN</h1>
        <p style="margin:0;font-size:10px;color:#A28D5B;text-transform:uppercase;letter-spacing:0.22em;font-weight:500;">${escapeHtml(c.brandDescriptor)}</p>
        <div style="width:160px;height:1px;background-color:#A28D5B;margin:22px auto 0;opacity:0.65;"></div>
      </td>
    </tr>
    ${heroSection}
    ${dualitySection}
    ${craftSection}
    ${invitationSection}
    <tr>
      <td style="border-top:1px solid #181818;background-color:#050505;padding:40px 32px;text-align:center;">
        <div style="font-size:20px;font-weight:900;letter-spacing:0.32em;color:#ffffff;text-transform:uppercase;margin-bottom:16px;">RODIN</div>
        <p style="margin:0 auto 22px;max-width:420px;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:0.14em;line-height:1.7;">
          Rodin Cars &amp; Motorsport Atelier<br />
          Farnham Campus, Surrey, UK &amp; Canterbury High Country, New Zealand
        </p>
        <div style="margin-bottom:22px;font-size:10px;text-transform:uppercase;letter-spacing:0.14em;color:#A0A0A0;">
          <a href="${escapeHtml(prefsUrl)}" style="color:#A0A0A0;text-decoration:none;">Email preferences</a>
          <span style="color:#333333;padding:0 10px;">&bull;</span>
          <a href="${escapeHtml(unsubscribeUrl)}" style="color:#A28D5B;text-decoration:none;">Unsubscribe</a>
        </div>
        <div style="width:64px;height:1px;background-color:#1F1F1F;margin:0 auto 18px;"></div>
        <div style="font-size:9px;color:#525252;line-height:1.65;">
          <p style="margin:0 0 8px;">${escapeHtml(c.footerNote)}</p>
          <p style="margin:0;color:#404040;">&copy; 2027 RODIN CARS LIMITED. ALL RIGHTS RESERVED. EXCEPTIONAL AUTOMOTIVE MANUFACTURE.</p>
        </div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument(newsletter?.subject || c.editionLabel || 'RODIN Chronicles', body, '#040404');
}

module.exports = {
  escapeHtml,
  getDefaultNewsletterContent,
  mergeNewsletterContent,
  renderClientContactEmail,
  renderAdminContactEmail,
  renderClientMediaEmail,
  renderAdminMediaEmail,
  renderPressTokenEmail,
  renderNewsletterEmail,
};
