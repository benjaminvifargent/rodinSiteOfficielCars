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

const COUNTRY_NAMES = {
  '+33': 'France',
  '+44': 'United Kingdom',
  '+64': 'New Zealand',
  '+1': 'United States / Canada',
  '+41': 'Switzerland',
  '+32': 'Belgium',
  '+49': 'Germany',
  '+39': 'Italy',
  '+34': 'Spain',
  '+31': 'Netherlands',
  '+352': 'Luxembourg',
  '+377': 'Monaco',
  '+971': 'UAE',
  '+61': 'Australia',
  '+81': 'Japan',
};

function formatPhone(sub) {
  if (!sub.phone) return '';
  const code = String(sub.countryCode || '').trim();
  const base = [code, sub.phone].filter(Boolean).join(' ').trim();
  const country = COUNTRY_NAMES[code];
  return country ? `${base} (${country})` : base;
}

function wrapEmailDocument(title, bodyHtml, bgHex = '#D6D2C4', baseUrl = '') {
  const fontsCssHref = baseUrl ? `${baseUrl.replace(/\/+$/, '')}/css/fonts.css` : '/css/fonts.css';
  const fontStack = "'Gotham', 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="${escapeHtml(fontsCssHref)}" />
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;700;900&display=swap" rel="stylesheet" />
  <style>
    body { margin: 0; padding: 0; background-color: ${bgHex}; color: #2B2B2B; font-family: ${fontStack}; font-weight: 400; letter-spacing: normal; -webkit-font-smoothing: antialiased; }
    a { color: inherit; }
    img { border: 0; outline: none; display: block; max-width: 100%; }
  </style>
</head>
<body style="margin:0;padding:36px 16px;background-color:${bgHex};color:#2B2B2B;font-family:${fontStack};font-weight:400;letter-spacing:normal;">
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
          <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Department / Role</div>
          <div style="font-size:12px;color:#8C7644;font-weight:700;">${escapeHtml(submission.role || 'Speculative')}</div>
        </td>
        <td style="padding:10px 0 4px 12px;vertical-align:top;width:50%;">
          <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Portfolio / CV Link</div>
          <div style="font-size:12px;color:#131313;font-weight:400;">${escapeHtml(submission.portfolio || 'Not provided')}</div>
        </td>
      </tr>`
    : '';

  const noteText =
    submission.message || 'No additional message provided.';

  const attachmentsList = Array.isArray(submission.attachments) && submission.attachments.length > 0
    ? `<div style="margin-top:12px;font-size:11px;color:#5E5B53;">Attached files: ${escapeHtml(submission.attachments.map((a) => a.filename).join(', '))}</div>`
    : '';

  const baseUrl = opts.baseUrl || '';
  const logoUrl = sanitizeUrl('/assets/svg/rodin-logo-dark.svg', baseUrl);
  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#F7F6F3;border:1px solid #C5C0B0;border-collapse:collapse;">
    <tr>
      <td style="background-color:#F7F6F3;padding:36px 32px;text-align:left;border-bottom:1px solid #DFDCD1;">
        <img src="${escapeHtml(logoUrl)}" alt="RODIN" style="height:26px;width:auto;display:inline-block;" />
      </td>
    </tr>
    <tr>
      <td style="padding:40px 32px 24px;text-align:left;">
        <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;font-weight:700;text-transform:uppercase;color:#131313;">Your request is in good hands!</h1>
        <p style="margin:0;max-width:500px;font-size:13px;font-weight:400;line-height:1.65;color:#4A4842;">
          ${isCareers
            ? 'Thank you for your application to RODIN. Your profile has been received by our Engineering &amp; Talent team.'
            : 'We are analyzing your request.'}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#EFECE4;border:1px solid #DFDCD1;padding:24px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid #DFDCD1;font-size:11px;font-weight:700;text-transform:uppercase;color:#8C7644;">
              Details of Your Inquiry
            </td>
          </tr>
          <tr>
            <td style="padding:14px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Applicant</div>
              <div style="font-size:12px;color:#131313;font-weight:700;">${escapeHtml(applicant)}</div>
            </td>
            <td style="padding:14px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Nature of Inquiry</div>
              <div style="font-size:12px;color:#8C7644;font-weight:700;text-transform:uppercase;">${escapeHtml(reasonLabel)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Preferred Contact Channel</div>
              <div style="font-size:12px;color:#131313;font-weight:400;">&#9679; ${escapeHtml(channelDetail)}</div>
            </td>
            <td style="padding:8px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Registered Email</div>
              <div style="font-size:12px;color:#131313;font-weight:400;">${escapeHtml(submission.email)}</div>
            </td>
          </tr>
          ${careerRows}
          <tr>
            <td colspan="2" style="padding:16px 0 0;border-top:1px solid #DFDCD1;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:6px;">Submitted Note</div>
              <div style="background-color:#F7F6F3;border-left:2px solid #A28D5B;padding:12px 14px;font-size:12px;font-weight:400;color:#2B2B2B;font-style:italic;line-height:1.6;">
                &ldquo;${escapeHtml(noteText)}&rdquo;
              </div>
              ${attachmentsList}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 32px;font-size:12px;font-weight:400;line-height:1.7;color:#4A4842;">
        <p style="margin:0 0 12px;">
          ${isCareers
            ? 'Our Motorsport Recruitment team will review your experience and qualifications and get back to you shortly.'
            : 'We will come back to you as soon as possible.'}
        </p>
        <p style="margin:0;">
          For your information, we have given the following code to your request : <strong style="color:#131313;font-weight:700;">${escapeHtml(submission.reference)}</strong>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#EFECE4;padding:24px 32px;border-top:1px solid #DFDCD1;text-align:center;font-size:10px;font-weight:400;color:#6E6A61;line-height:1.6;">
        <div style="color:#5E5B53;">This confidential message is sent to you following your request on rodin-cars.com. &copy; 2027 RODIN. All rights reserved.</div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Acknowledgment of Your Request', body, '#D6D2C4', baseUrl);
}

/* ==========================================================================
   2. INTERNAL TEAM NOTIFICATION EMAIL — RODIN (Stitch 9579fa60f9544db2aa69c641dabd47e5)
   ========================================================================== */
function renderAdminNotificationEmail(submission, opts = {}, variant = 'contact') {
  const baseUrl = opts.baseUrl || '';
  const applicant = formatFullName(submission);
  const reasonLabel = formatReasonLabel(submission.reason);
  const modeLabel = formatContactMode(submission.contactMode);
  const phone = formatPhone(submission);
  const waDigits = phone.replace(/[^0-9]/g, '');
  const isCareers = submission.channel === 'careers';
  const isMedia = variant === 'media';

  const whatsappBtn = submission.contactMode === 'whatsapp' && waDigits
    ? `<td style="padding-right:10px;">
         <a href="https://wa.me/${escapeHtml(waDigits)}" style="display:block;text-align:center;background-color:#25D366;color:#000000;font-weight:700;font-size:11px;text-transform:uppercase;padding:12px 16px;text-decoration:none;">Open WhatsApp Conversation</a>
       </td>`
    : '';

  const adminUrl = sanitizeUrl('/press-admin.html', baseUrl);

  const careerExtras = isCareers
    ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #DFDCD1;font-size:11px;color:#2B2B2B;">
         <div><strong style="color:#8C7644;font-weight:700;">Department / Role:</strong> ${escapeHtml(submission.role || '—')}</div>
         ${submission.portfolio ? `<div style="margin-top:4px;"><strong style="color:#8C7644;font-weight:700;">Portfolio / CV:</strong> ${escapeHtml(submission.portfolio)}</div>` : ''}
         ${Array.isArray(submission.attachments) && submission.attachments.length > 0
           ? `<div style="margin-top:4px;"><strong style="color:#8C7644;font-weight:700;">Attachments:</strong> ${submission.attachments.map((a) => `<a href="${escapeHtml(resolveAssetUrl(a.url, baseUrl))}" style="color:#131313;text-decoration:underline;">${escapeHtml(a.filename)}</a>`).join(', ')}</div>`
           : ''}
       </div>`
    : '';

  const mediaExtras = isMedia && (submission.publication || submission.modelId || submission.circuit)
    ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #DFDCD1;font-size:11px;color:#2B2B2B;">
         ${submission.publication ? `<div><strong style="color:#8C7644;font-weight:700;">Editorial Office / Media:</strong> ${escapeHtml(submission.publication)}</div>` : ''}
         ${submission.modelId ? `<div style="margin-top:4px;"><strong style="color:#8C7644;font-weight:700;">Press Kit / Model:</strong> ${escapeHtml(submission.modelId)}</div>` : ''}
         ${submission.circuit ? `<div style="margin-top:4px;"><strong style="color:#8C7644;font-weight:700;">Circuit / Track Slot:</strong> ${escapeHtml(submission.circuit)}</div>` : ''}
       </div>`
    : '';

  const headingTitle = isMedia
    ? 'New Press &amp; Accreditation Request Received'
    : (isCareers ? 'New Speculative Application Received' : 'New Client Request Received');
  const docTitle = isMedia
    ? 'RODIN Press Office Internal Alert — New Press Request'
    : 'RODIN Concierge Internal Alert — New Client Request';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#F7F6F3;border:1px solid #C5C0B0;border-collapse:collapse;">
    <tr>
      <td style="padding:26px 32px;background-color:#EFECE4;border-bottom:1px solid #DFDCD1;">
        <h1 style="margin:0;font-size:20px;font-weight:700;text-transform:uppercase;color:#131313;">
          ${headingTitle}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:20px;margin-bottom:20px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 10px;border-bottom:1px solid #DFDCD1;font-size:10px;font-weight:700;text-transform:uppercase;color:#8C7644;">
              APPLICANT IDENTITY
            </td>
          </tr>
          <tr>
            <td style="padding:12px 12px 6px 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-bottom:3px;">Title &amp; Name</div>
              <div style="font-size:14px;color:#131313;font-weight:700;">${escapeHtml(applicant)}</div>
            </td>
            <td style="padding:12px 0 6px 12px;width:50%;vertical-align:top;">
              <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-bottom:3px;">Stated Reason</div>
              <div style="font-size:13px;color:#8C7644;font-weight:700;">${escapeHtml(reasonLabel)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:6px 12px 0 0;width:50%;vertical-align:top;">
              <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-bottom:3px;">Email</div>
              <a href="mailto:${escapeHtml(submission.email)}" style="font-size:12px;font-weight:400;color:#2B2B2B;text-decoration:underline;">${escapeHtml(submission.email)}</a>
            </td>
            <td style="padding:6px 0 0 12px;width:50%;vertical-align:top;">
              <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-bottom:3px;">Phone</div>
              <div style="font-size:12px;font-weight:400;color:#2B2B2B;">${escapeHtml(phone || 'Not provided')}</div>
            </td>
          </tr>
          ${careerExtras ? `<tr><td colspan="2">${careerExtras}</td></tr>` : ''}
          ${mediaExtras ? `<tr><td colspan="2">${mediaExtras}</td></tr>` : ''}
        </table>

        <div style="background-color:#EFECE4;border:1px solid #DFDCD1;border-left:4px solid #A28D5B;padding:18px 20px;margin-bottom:20px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              <td style="vertical-align:middle;font-size:10px;text-transform:uppercase;color:#8C7644;font-weight:700;">CLIENT'S PREFERRED CONTACT CHANNEL</td>
              <td align="right" style="vertical-align:middle;">
                <span style="display:inline-block;background-color:#A28D5B;color:#FFFFFF;font-size:9px;font-weight:700;padding:3px 8px;text-transform:uppercase;vertical-align:middle;">${escapeHtml(modeLabel.toUpperCase())}</span>
              </td>
            </tr>
          </table>
        </div>

        <div style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:18px 20px;margin-bottom:20px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#6E6A61;margin-bottom:10px;">PROSPECT MESSAGE</div>
          <div style="background-color:#F7F6F3;border:1px solid #DFDCD1;padding:14px;font-size:12px;font-weight:400;color:#2B2B2B;line-height:1.6;">
            &ldquo;${escapeHtml(submission.message || 'No additional message provided.')}&rdquo;
          </div>
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#EFECE4;border:1px solid #DFDCD1;padding:12px;margin-bottom:20px;font-size:10px;font-weight:400;color:#5E5B53;">
          <tr>
            <td style="width:33%;"><span style="color:#8E8A80;display:block;">SOURCE:</span> ${escapeHtml(submission.source || (isMedia ? 'Rodin Press Form' : 'Rodin Web Form'))}</td>
            <td style="width:33%;"><span style="color:#8E8A80;display:block;">REFERENCE:</span> ${escapeHtml(submission.reference)}</td>
            <td style="width:34%;"><span style="color:#8E8A80;display:block;">TIMESTAMP:</span> ${escapeHtml(formatDateTime(submission.createdAt))}</td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            ${whatsappBtn}
            <td style="padding-right:10px;">
              <a href="mailto:${escapeHtml(submission.email)}?subject=${encodeURIComponent(`Re: RODIN Inquiry (${submission.reference})`)}" style="display:block;text-align:center;background-color:#A28D5B;color:#FFFFFF;font-weight:700;font-size:11px;text-transform:uppercase;padding:12px 16px;text-decoration:none;">Reply by Email</a>
            </td>
            <td>
              <a href="${escapeHtml(adminUrl)}" style="display:block;text-align:center;background-color:#F7F6F3;border:1px solid #A28D5B;color:#8C7644;font-weight:700;font-size:11px;text-transform:uppercase;padding:11px 16px;text-decoration:none;">Open RODIN Admin</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument(docTitle, body, '#D6D2C4', baseUrl);
}

function renderAdminContactEmail(submission, opts = {}) {
  return renderAdminNotificationEmail(submission, opts, 'contact');
}

/* ==========================================================================
   3. CLIENT CONFIRMATION EMAIL — MEDIA & PRESS (Stitch 94ca2b69e5294544bea19dbc2bfaac92)
   ========================================================================== */
function renderClientMediaEmail(submission, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const logoUrl = sanitizeUrl('/assets/svg/rodin-logo-dark.svg', baseUrl);
  const applicant = formatFullName(submission);
  const phone = formatPhone(submission);
  const channelText = submission.circuit
    ? `Track Session: ${submission.circuit}`
    : `${formatContactMode(submission.contactMode)}${phone ? ` (${phone})` : ''}`;
  const publication = submission.publication ? `<div style="font-size:11px;color:#5E5B53;margin-top:2px;">${escapeHtml(submission.publication)}</div>` : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:672px;margin:0 auto;background-color:#F7F6F3;border:1px solid #C5C0B0;border-collapse:collapse;">
    <tr>
      <td style="background-color:#F7F6F3;padding:36px 32px;text-align:left;border-bottom:1px solid #DFDCD1;">
        <img src="${escapeHtml(logoUrl)}" alt="RODIN" style="height:26px;width:auto;display:inline-block;" />
      </td>
    </tr>
    <tr>
      <td style="padding:40px 32px 24px;text-align:left;">
        <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;font-weight:700;text-transform:uppercase;color:#131313;">Your accreditation request is in good hands!</h1>
        <p style="margin:0;max-width:520px;font-size:13px;font-weight:400;line-height:1.65;color:#4A4842;">
          Thank you for your interest in RODIN. Your request will be studied by our team soon.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#EFECE4;border:1px solid #DFDCD1;padding:24px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid #DFDCD1;font-size:11px;font-weight:700;text-transform:uppercase;color:#8C7644;">
              Request Details
            </td>
          </tr>
          <tr>
            <td style="padding:14px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Applicant &amp; Editorial Team</div>
              <div style="font-size:12px;color:#131313;font-weight:700;">${escapeHtml(applicant)}</div>
              ${publication}
            </td>
            <td style="padding:14px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Nature of Request</div>
              <div style="font-size:12px;color:#8C7644;font-weight:700;text-transform:uppercase;">${escapeHtml(formatReasonLabel(submission.reason))}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Preferred Contact / Track</div>
              <div style="font-size:12px;color:#131313;font-weight:400;">&#9679; ${escapeHtml(channelText)}</div>
            </td>
            <td style="padding:8px 0 8px 12px;vertical-align:top;width:50%;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Registered Email</div>
              <div style="font-size:12px;color:#131313;font-weight:400;">${escapeHtml(submission.email || 'Via Press Portal')}</div>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding:16px 0 0;border-top:1px solid #DFDCD1;">
              <div style="font-size:10px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:6px;">Request &amp; Submitted Note</div>
              <div style="background-color:#F7F6F3;border-left:2px solid #A28D5B;padding:12px 14px;font-size:12px;font-weight:400;color:#2B2B2B;font-style:italic;line-height:1.6;">
                &ldquo;${escapeHtml(submission.message || (submission.circuit ? `Track test accreditation requested for ${submission.circuit}.` : 'Press kit & media accreditation request.'))}&rdquo;
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px 32px;font-size:12px;font-weight:400;line-height:1.7;color:#4A4842;">
        <p style="margin:0 0 12px;">
          We will come back to you as soon as possible.
        </p>
        <p style="margin:0;">
          For your information, we have given the following code to your request : <strong style="color:#131313;font-weight:700;">${escapeHtml(submission.reference)}</strong>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#EFECE4;padding:24px 32px;border-top:1px solid #DFDCD1;text-align:center;font-size:10px;font-weight:400;color:#6E6A61;line-height:1.6;">
        <div style="color:#5E5B53;">This confidential message is sent to you following your request on rodin-cars.com. &copy; 2027 RODIN. All rights reserved.</div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Acknowledgment of Your Press Request', body, '#D6D2C4', baseUrl);
}

/* ==========================================================================
   4. INTERNAL PRESS DESK NOTIFICATION EMAIL (SLA < 12h) (Stitch c76fd78d64d243d78a5ad36cd2803fd2)
   ========================================================================== */
function renderAdminMediaEmail(submission, opts = {}) {
  return renderAdminNotificationEmail(submission, opts, 'media');
}

/* ==========================================================================
   5. ACCÈS CONFIDENTIELS & CLÉS TOKEN SOUS EMBARGO (Stitch 8c1ba7f346504938938b8192e74e12ab)
   ========================================================================== */
function renderPressTokenEmail(payload, opts = {}) {
  const baseUrl = opts.baseUrl || '';
  const rawRecipient = String(payload.recipientName || '').trim();
  const greetingLine = rawRecipient
    ? (/^dear\b/i.test(rawRecipient) ? `${rawRecipient},` : `Dear ${rawRecipient},`)
    : 'Dear Colleague,';
  const recipientEmail = payload.recipientEmail || '';
  const tokenCode = payload.tokenCode || '';
  const scopeLabel = payload.scopeLabel || 'Full Master 8K + Press Kits';
  const validity = payload.validity || '72 hours';
  const portalUrl = sanitizeUrl(payload.portalUrl || '/log-press.html', baseUrl);
  const logoUrl = sanitizeUrl('/assets/svg/rodin-logo-dark.svg', baseUrl);

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:0 auto;background-color:#F7F6F3;border:1px solid #C5C0B0;border-collapse:collapse;">
    <tr>
      <td style="padding:36px 32px 24px;">
        <div style="text-align:left;padding:24px 0 36px;">
          <img src="${escapeHtml(logoUrl)}" alt="RODIN" style="height:26px;width:auto;display:inline-block;" />
        </div>

        <div style="text-align:left;margin-bottom:26px;">
          <h1 style="margin:0;font-size:26px;font-weight:700;text-transform:uppercase;color:#131313;line-height:1.2;">
            YOUR CONFIDENTIAL ACCESS
          </h1>
          <p style="margin:14px 0 0;max-width:560px;font-size:13px;font-weight:400;color:#4A4842;line-height:1.65;">
            ${escapeHtml(greetingLine)}<br />
            We are pleased to confirm your accreditation to access the media section of RODIN's website.<br />
            You'll find below the details to login.<br />
            Please note that you absolutely need to click on the ACCESS button to activate your account.
          </p>
        </div>

        <div style="background-color:#EFECE4;border-left:2px solid #A28D5B;padding:16px;margin-bottom:26px;font-size:11px;font-weight:400;line-height:1.6;color:#2B2B2B;">
          <strong style="color:#131313;font-weight:700;text-transform:uppercase;">UNDERTAKING &amp; EDITORIAL RESPONSIBILITY CLAUSE:</strong>
          Technical data, 8K master photography, and test documentation are strictly embargoed. Any public broadcast, reproduction, or sharing of these credentials prior to the official embargo lift time will result in immediate revocation of accreditation without notice.
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#EFECE4;border:1px solid #DFDCD1;padding:24px;margin-bottom:28px;border-collapse:collapse;">
          <tr>
            <td colspan="2" style="padding:0 0 14px;border-bottom:1px solid #DFDCD1;font-size:11px;font-weight:700;text-transform:uppercase;color:#131313;">
              &#9632; SECURE CREDENTIALS &amp; TOKEN KEY
            </td>
          </tr>
          <tr>
            <td style="padding:16px 8px 16px 0;width:50%;vertical-align:top;">
              <div style="background-color:#F7F6F3;border:1px solid #DFDCD1;padding:14px;">
                <div style="font-size:9px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Media ID / Login</div>
                <div style="font-size:13px;font-weight:400;color:#131313;word-break:break-all;">${escapeHtml(recipientEmail)}</div>
              </div>
            </td>
            <td style="padding:16px 0 16px 8px;width:50%;vertical-align:top;">
              <div style="background-color:#F7F6F3;border:1px solid #DFDCD1;padding:14px;">
                <div style="font-size:9px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:4px;">Accredited Scope</div>
                <div style="font-size:13px;font-weight:700;color:#8C7644;text-transform:uppercase;">${escapeHtml(scopeLabel)}</div>
              </div>
            </td>
          </tr>
          <tr>
            <td colspan="2">
              <div style="background-color:#F7F6F3;border:1px solid #C5C0B0;padding:18px;">
                <div style="font-size:10px;text-transform:uppercase;color:#4A4842;font-weight:700;margin-bottom:10px;">
                  PRESS ACCREDITATION KEY (TOKEN)
                </div>
                <div style="background-color:#EFECE4;border:1px solid #C5C0B0;padding:14px 16px;font-size:16px;font-weight:700;color:#131313;text-align:center;">
                  ${escapeHtml(tokenCode)}
                </div>
                <div style="margin-top:10px;font-size:10px;font-weight:400;color:#5E5B53;">
                  Access duration: <strong style="color:#131313;font-weight:700;">${escapeHtml(validity)}</strong>
                </div>
              </div>
            </td>
          </tr>
        </table>

        <div style="text-align:center;margin-bottom:28px;">
          <a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:16px 34px;background-color:#A28D5B;color:#FFFFFF;font-weight:700;font-size:12px;text-transform:uppercase;text-decoration:none;">
            ACCESS THE MEDIA PORTAL
          </a>
          <div style="font-size:10px;font-weight:400;color:#5E5B53;text-transform:uppercase;margin-top:10px;">
            Enter your email above and the token key on the login page
          </div>
        </div>
        <div style="text-align:left;font-size:13px;font-weight:400;color:#4A4842;line-height:1.65;">
          We remain at your disposal for any additional information.<br />
          Kind regards.
        </div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument('RODIN — Confidential Access & Embargoed Press Token Key', body, '#D6D2C4', baseUrl);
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
  const logoUrl = sanitizeUrl('/assets/svg/rodin-logo-dark.svg', baseUrl);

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
      <td style="padding:28px 36px 40px;background-color:#F7F6F3;border-bottom:1px solid #DFDCD1;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#8C7644;margin-bottom:10px;">
          &#9632; ${escapeHtml(c.hero.badge)}
        </div>
        <h2 style="margin:0 0 14px;font-size:26px;font-weight:700;text-transform:uppercase;color:#131313;line-height:1.2;">
          ${escapeHtml(c.hero.title)}
        </h2>
        <p style="margin:0 0 24px;font-size:14px;font-weight:400;line-height:1.7;color:#4A4842;max-width:560px;">
          ${escapeHtml(c.hero.body)}
        </p>
        ${c.hero.ctaLabel ? `<a href="${escapeHtml(sanitizeUrl(c.hero.ctaUrl, baseUrl))}" style="display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;color:#8C7644;text-decoration:none;border-bottom:1px solid #A28D5B;padding-bottom:4px;">${escapeHtml(c.hero.ctaLabel)} &rarr;</a>` : ''}
      </td>
    </tr>`
    : '';

  const dualitySection = c.duality.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#F7F6F3;border-bottom:1px solid #DFDCD1;">
        <div style="text-align:center;margin-bottom:32px;">
          <div style="font-size:9px;font-weight:400;text-transform:uppercase;color:#6E6A61;margin-bottom:8px;">${escapeHtml(c.duality.eyebrow)}</div>
          <h2 style="margin:0;font-size:21px;font-weight:700;text-transform:uppercase;color:#131313;">${escapeHtml(c.duality.title)}</h2>
          <div style="width:48px;height:1px;background-color:#A28D5B;margin:12px auto 0;"></div>
        </div>

        <!-- Road Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:20px;margin-bottom:24px;border-collapse:collapse;">
          <tr>
            <td>
              ${roadImg ? `<img src="${escapeHtml(roadImg)}" alt="${escapeHtml(c.duality.road.title)}" width="600" style="width:100%;height:auto;border:1px solid #DFDCD1;margin-bottom:16px;" />` : ''}
              <div style="margin-bottom:8px;">
                <span style="font-size:16px;font-weight:700;text-transform:uppercase;color:#131313;">
                  ${escapeHtml(c.duality.road.title)} <span style="color:#8C7644;">${escapeHtml(c.duality.road.accent)}</span>
                </span>
                <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.duality.road.subtitle)}</div>
              </div>
              <p style="margin:0 0 14px;font-size:13px;font-weight:400;color:#4A4842;line-height:1.65;">${escapeHtml(c.duality.road.body)}</p>
              <div style="padding-top:10px;border-top:1px solid #DFDCD1;font-size:11px;font-weight:400;color:#5E5B53;">
                <span>${escapeHtml(c.duality.road.specLeft)}</span>
                <span style="float:right;">${escapeHtml(c.duality.road.specRight)}</span>
              </div>
            </td>
          </tr>
        </table>

        <!-- Track Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:20px;margin-bottom:28px;border-collapse:collapse;">
          <tr>
            <td>
              ${trackImg ? `<img src="${escapeHtml(trackImg)}" alt="${escapeHtml(c.duality.track.title)}" width="600" style="width:100%;height:auto;border:1px solid #DFDCD1;margin-bottom:16px;" />` : ''}
              <div style="margin-bottom:8px;">
                <span style="font-size:16px;font-weight:700;text-transform:uppercase;color:#131313;">
                  ${escapeHtml(c.duality.track.title)} <span style="color:#8C7644;">${escapeHtml(c.duality.track.accent)}</span>
                </span>
                <div style="font-size:10px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.duality.track.subtitle)}</div>
              </div>
              <p style="margin:0 0 14px;font-size:13px;font-weight:400;color:#4A4842;line-height:1.65;">${escapeHtml(c.duality.track.body)}</p>
              <div style="padding-top:10px;border-top:1px solid #DFDCD1;font-size:11px;font-weight:400;color:#5E5B53;">
                <span>${escapeHtml(c.duality.track.specLeft)}</span>
                <span style="float:right;">${escapeHtml(c.duality.track.specRight)}</span>
              </div>
            </td>
          </tr>
        </table>

        ${c.duality.ctaLabel ? `
        <div style="text-align:center;">
          <a href="${escapeHtml(sanitizeUrl(c.duality.ctaUrl, baseUrl))}" style="display:inline-block;padding:14px 34px;border:1px solid #A28D5B;color:#8C7644;font-weight:700;font-size:11px;text-transform:uppercase;text-decoration:none;">
            ${escapeHtml(c.duality.ctaLabel)}
          </a>
        </div>` : ''}
      </td>
    </tr>`
    : '';

  const craftSection = c.craft.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#F7F6F3;border-bottom:1px solid #DFDCD1;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="width:48%;vertical-align:top;padding-right:16px;">
              <div style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:8px;">
                ${craftImg ? `<img src="${escapeHtml(craftImg)}" alt="${escapeHtml(c.craft.title)}" width="300" style="width:100%;height:auto;" />` : ''}
                <div style="padding:10px 4px 4px;font-size:9px;font-weight:400;color:#5E5B53;text-transform:uppercase;">
                  <span>${escapeHtml(c.craft.captionLeft)}</span>
                  <span style="float:right;">${escapeHtml(c.craft.captionRight)}</span>
                </div>
              </div>
            </td>
            <td style="width:52%;vertical-align:top;padding-left:16px;">
              <div style="font-size:9px;text-transform:uppercase;color:#8C7644;font-weight:700;margin-bottom:8px;">${escapeHtml(c.craft.eyebrow)}</div>
              <h2 style="margin:0 0 12px;font-size:19px;font-weight:700;text-transform:uppercase;color:#131313;line-height:1.3;">${escapeHtml(c.craft.title)}</h2>
              <p style="margin:0 0 10px;font-size:12px;font-weight:400;color:#4A4842;line-height:1.65;">${escapeHtml(c.craft.body1)}</p>
              <p style="margin:0 0 14px;font-size:12px;font-weight:400;color:#5E5B53;line-height:1.65;">${escapeHtml(c.craft.body2)}</p>
              ${c.craft.ctaLabel ? `<a href="${escapeHtml(sanitizeUrl(c.craft.ctaUrl, baseUrl))}" style="font-size:11px;font-weight:700;text-transform:uppercase;color:#131313;text-decoration:none;border-bottom:1px solid #131313;padding-bottom:2px;">${escapeHtml(c.craft.ctaLabel)}</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>`
    : '';

  const invitationSection = c.invitation.enabled !== false
    ? `
    <tr>
      <td style="padding:40px 36px;background-color:#F7F6F3;">
        <div style="border:1px solid #DFDCD1;background-color:#EFECE4;padding:34px 26px;text-align:center;">
          <div style="display:inline-block;padding:6px 14px;background-color:#F7F6F3;border:1px solid #C5C0B0;margin-bottom:20px;font-size:9px;text-transform:uppercase;color:#8C7644;font-weight:700;">
            ${escapeHtml(c.invitation.badge)}
          </div>
          <h2 style="margin:0 0 16px;font-size:21px;font-weight:700;text-transform:uppercase;color:#131313;">
            ${escapeHtml(c.invitation.title)}
          </h2>
          <div style="margin:18px auto;padding:16px 0;border-top:1px solid #DFDCD1;border-bottom:1px solid #DFDCD1;max-width:420px;">
            <div style="font-size:13px;font-weight:700;color:#131313;text-transform:uppercase;">${escapeHtml(c.invitation.dates)}</div>
            <div style="font-size:11px;font-weight:400;color:#5E5B53;text-transform:uppercase;margin-top:4px;">${escapeHtml(c.invitation.location)}</div>
          </div>
          <p style="margin:0 auto 24px;max-width:480px;font-size:12px;font-weight:400;color:#4A4842;line-height:1.7;">
            ${escapeHtml(c.invitation.body)}
          </p>
          ${c.invitation.ctaLabel ? `
          <div>
            <a href="${escapeHtml(sanitizeUrl(c.invitation.ctaUrl, baseUrl))}" style="display:inline-block;padding:15px 32px;background-color:#A28D5B;color:#FFFFFF;font-weight:700;font-size:11px;text-transform:uppercase;text-decoration:none;">
              ${escapeHtml(c.invitation.ctaLabel)}
            </a>
          </div>` : ''}
          <div style="font-size:9px;font-weight:400;color:#6E6A61;text-transform:uppercase;margin-top:14px;">
            ${escapeHtml(c.invitation.note)}
          </div>
        </div>
      </td>
    </tr>`
    : '';

  const body = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:700px;margin:0 auto;background-color:#F7F6F3;border:1px solid #C5C0B0;border-collapse:collapse;">
    <tr>
      <td style="border-bottom:1px solid #DFDCD1;background-color:#EFECE4;padding:14px 24px;font-size:10px;font-weight:400;text-transform:uppercase;color:#5E5B53;">
        <span>&#9679; ${escapeHtml(c.editionLabel)}</span>
        <a href="${escapeHtml(viewOnlineUrl)}" style="float:right;color:#8C7644;text-decoration:none;">View online version &#8599;</a>
      </td>
    </tr>
    <tr>
      <td style="padding:38px 24px 30px;text-align:center;background-color:#F7F6F3;">
        <img src="${escapeHtml(logoUrl)}" alt="RODIN" style="height:28px;width:auto;display:inline-block;margin:0 auto 12px;" />
        <p style="margin:0;font-size:10px;color:#8C7644;text-transform:uppercase;font-weight:400;">${escapeHtml(c.brandDescriptor)}</p>
        <div style="width:160px;height:1px;background-color:#A28D5B;margin:22px auto 0;opacity:0.65;"></div>
      </td>
    </tr>
    ${heroSection}
    ${dualitySection}
    ${craftSection}
    ${invitationSection}
    <tr>
      <td style="border-top:1px solid #DFDCD1;background-color:#EFECE4;padding:40px 32px;text-align:center;">
        <div style="font-size:20px;font-weight:700;color:#131313;text-transform:uppercase;margin-bottom:16px;">RODIN</div>
        <p style="margin:0 auto 22px;max-width:420px;font-size:10px;font-weight:400;color:#5E5B53;text-transform:uppercase;line-height:1.7;">
          Rodin Cars &amp; Motorsport Atelier<br />
          Farnham Campus, Surrey, UK &amp; Canterbury High Country, New Zealand
        </p>
        <div style="margin-bottom:22px;font-size:10px;font-weight:400;text-transform:uppercase;color:#4A4842;">
          <a href="${escapeHtml(prefsUrl)}" style="color:#4A4842;text-decoration:none;">Email preferences</a>
          <span style="color:#C5C0B0;padding:0 10px;">&bull;</span>
          <a href="${escapeHtml(unsubscribeUrl)}" style="color:#8C7644;text-decoration:none;">Unsubscribe</a>
        </div>
        <div style="width:64px;height:1px;background-color:#DFDCD1;margin:0 auto 18px;"></div>
        <div style="font-size:9px;font-weight:400;color:#6E6A61;line-height:1.65;">
          <p style="margin:0 0 8px;">${escapeHtml(c.footerNote)}</p>
          <p style="margin:0;color:#7D7970;">&copy; 2027 RODIN CARS LIMITED. ALL RIGHTS RESERVED. EXCEPTIONAL AUTOMOTIVE MANUFACTURE.</p>
        </div>
      </td>
    </tr>
  </table>`;

  return wrapEmailDocument(newsletter?.subject || c.editionLabel || 'RODIN Chronicles', body, '#D6D2C4', baseUrl);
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
