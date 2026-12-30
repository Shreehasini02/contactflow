import nodemailer from 'nodemailer';
import { escapeHtml } from './submissions.js';

const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isMailerConfigured(env = process.env) {
  if (typeof env.SMTP_URL === 'string' && env.SMTP_URL.trim()) return true;
  return Boolean(
    typeof env.SMTP_HOST === 'string' && env.SMTP_HOST.trim()
    && typeof env.SMTP_USER === 'string' && env.SMTP_USER.trim()
    && typeof env.SMTP_PASS === 'string' && env.SMTP_PASS.trim(),
  );
}

export function buildSubmissionEmail({ formName, recipientEmail, submissionId, submissionData, receivedAt }) {
  const entries = Object.entries(submissionData ?? {});
  const senderEmail = entries.find(([k]) => k.toLowerCase() === 'email')?.[1];
  const replyTo = typeof senderEmail === 'string' && SIMPLE_EMAIL.test(senderEmail.trim())
    ? senderEmail.trim()
    : undefined;

  const subject = `New submission: ${formName}`;

  const textLines = [
    `You received a new submission for "${formName}".`,
    `Received: ${new Date(receivedAt).toUTCString()}`,
    `Submission ID: ${submissionId}`,
    '',
    ...entries.map(([key, value]) => `${key}: ${value ?? ''}`),
  ];

  const htmlRows = entries
    .map(([key, value]) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e5;font-weight:600;color:#404040;vertical-align:top;width:160px;">${escapeHtml(key)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e5;color:#0a0a0a;white-space:pre-wrap;">${escapeHtml(value ?? '')}</td>
      </tr>`)
    .join('');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fafafa;font-family:Inter,system-ui,sans-serif;color:#0a0a0a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:14px;padding:24px;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#737373;">CONTACT-FLOW</p>
      <h1 style="margin:0 0 8px;font-size:20px;">New submission for ${escapeHtml(formName)}</h1>
      <p style="margin:0 0 18px;font-size:13px;color:#525252;">Received ${escapeHtml(new Date(receivedAt).toUTCString())}</p>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5e5e5;border-radius:10px;font-size:14px;">
        ${htmlRows}
      </table>
      <p style="margin:16px 0 0;font-size:12px;color:#737373;">Submission ID: ${escapeHtml(submissionId)}</p>
    </div>
  </body>
</html>`;

  return {
    to: recipientEmail,
    replyTo,
    subject,
    text: textLines.join('\n'),
    html,
  };
}

export function createMailer(env = process.env) {
  let cachedTransport = null;

  function getTransport() {
    if (cachedTransport) return cachedTransport;
    if (typeof env.SMTP_URL === 'string' && env.SMTP_URL.trim()) {
      cachedTransport = nodemailer.createTransport(env.SMTP_URL.trim());
      return cachedTransport;
    }
    if (!isMailerConfigured(env)) return null;

    const port = Number.parseInt(String(env.SMTP_PORT || '587'), 10) || 587;
    const secure = env.SMTP_SECURE === 'true' || port === 465;

    cachedTransport = nodemailer.createTransport({
      host: env.SMTP_HOST.trim(),
      port,
      secure,
      auth: {
        user: env.SMTP_USER.trim(),
        pass: env.SMTP_PASS.trim(),
      },
    });
    return cachedTransport;
  }

  return {
    isConfigured: () => isMailerConfigured(env),
    async sendSubmissionNotification({ formName, recipientEmail, submissionId, submissionData, receivedAt }) {
      if (!recipientEmail) return { sent: false, reason: 'NO_RECIPIENT' };
      const transport = getTransport();
      if (!transport) return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };

      const from = (typeof env.SMTP_FROM === 'string' && env.SMTP_FROM.trim())
        ? env.SMTP_FROM.trim()
        : `Contact-Flow <${env.SMTP_USER?.trim() || 'no-reply@contact-flow.local'}>`;

      const message = buildSubmissionEmail({
        formName,
        recipientEmail,
        submissionId,
        submissionData,
        receivedAt,
      });

      await transport.sendMail({ from, ...message });
      return { sent: true, to: recipientEmail };
    },
    async sendAutoResponder({ formName, senderEmail, subject, message, submissionData = {} }) {
      if (!senderEmail || !SIMPLE_EMAIL.test(String(senderEmail).trim())) {
        return { sent: false, reason: 'NO_SENDER_EMAIL' };
      }
      const transport = getTransport();
      if (!transport) return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };

      const from = (typeof env.SMTP_FROM === 'string' && env.SMTP_FROM.trim())
        ? env.SMTP_FROM.trim()
        : `Contact-Flow <${env.SMTP_USER?.trim() || 'no-reply@contact-flow.local'}>`;

      const entries = Object.entries(submissionData ?? {});
      const senderName = String(entries.find(([k]) => k.toLowerCase() === 'name')?.[1] ?? 'there');
      const rawMessage = String(entries.find(([k]) => k.toLowerCase() === 'message')?.[1] ?? '');
      const messagePreview = rawMessage.length > 80 ? `${rawMessage.slice(0, 77)}...` : rawMessage;

      const interpolate = (template) => String(template)
        .replaceAll('{name}', senderName)
        .replaceAll('{message_preview}', messagePreview);

      const finalSubject = (typeof subject === 'string' && subject.trim())
        ? interpolate(subject.trim())
        : `Thank you for reaching out — ${formName}`;
      const finalBody = (typeof message === 'string' && message.trim())
        ? interpolate(message.trim())
        : `Thank you for reaching out! We received your submission for "${formName}" and will get back to you soon.`;

      const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fafafa;font-family:Inter,system-ui,sans-serif;color:#0a0a0a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:14px;padding:24px;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#737373;">${escapeHtml(formName)}</p>
      <h1 style="margin:0 0 12px;font-size:20px;">${escapeHtml(finalSubject)}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#262626;white-space:pre-wrap;">${escapeHtml(finalBody)}</p>
    </div>
  </body>
</html>`;

      await transport.sendMail({
        from,
        to: String(senderEmail).trim(),
        subject: finalSubject,
        text: finalBody,
        html,
      });
      return { sent: true, to: String(senderEmail).trim() };
    },
  };
}
