export function validateWebhookUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return null;
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function formatWebhookPayload({
  webhookUrl,
  formId,
  formName,
  submissionId,
  data,
  attachments = [],
  createdAt,
}) {
  const entries = Object.entries(data ?? {}).slice(0, 20);
  const lowerUrl = String(webhookUrl || '').toLowerCase();

  if (lowerUrl.includes('discord.com/api/webhooks') || lowerUrl.includes('discordapp.com/api/webhooks')) {
    const fields = entries.map(([name, value]) => ({
      name: String(name).slice(0, 256),
      value: String(value ?? '—').slice(0, 1024) || '—',
      inline: true,
    }));
    if (attachments.length > 0) {
      fields.push({
        name: 'Attachments',
        value: attachments.map((item) => item.filename).join(', ').slice(0, 1024),
        inline: false,
      });
    }
    return {
      content: `New submission for **${formName}**`,
      embeds: [
        {
          title: formName,
          fields,
          footer: { text: `Submission ID: ${submissionId}` },
          timestamp: new Date(createdAt).toISOString(),
        },
      ],
    };
  }

  if (lowerUrl.includes('hooks.slack.com')) {
    const lines = entries.map(([key, value]) => `*${key}:* ${String(value ?? '')}`);
    if (attachments.length > 0) {
      lines.push(`*Attachments:* ${attachments.map((item) => item.filename).join(', ')}`);
    }
    return {
      text: `New submission for *${formName}*\n${lines.join('\n')}`,
    };
  }

  return {
    event: 'submission.created',
    form: { id: formId, name: formName },
    submission: {
      id: submissionId,
      data,
      attachments,
      createdAt: new Date(createdAt).toISOString(),
    },
  };
}

export async function deliverWebhook({
  webhookUrl,
  formId,
  formName,
  submissionId,
  data,
  attachments = [],
  createdAt,
  fetchImpl = fetch,
}) {
  if (!webhookUrl) return { delivered: false, reason: 'NO_WEBHOOK' };

  const payload = formatWebhookPayload({
    webhookUrl,
    formId,
    formName,
    submissionId,
    data,
    attachments,
    createdAt,
  });

  const response = await fetchImpl(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Webhook responded with status ${response.status}`);
  }

  return { delivered: true, status: response.status };
}
