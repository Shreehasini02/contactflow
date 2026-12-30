import { useEffect, useMemo, useState } from 'react';
import { api } from './api';

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'settings', label: 'Settings & Integrations' },
  { id: 'submissions', label: 'Submissions Log' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'analytics', label: 'Analytics' },
];

function buildInitialDraft(form) {
  if (!form) {
    return {
      name: '',
      description: '',
      active: true,
      honeypotEnabled: true,
      captchaProvider: 'none',
      captchaSecret: '',
      allowedDomains: [],
      rateLimitMax: 60,
      notificationEmail: '',
      autoResponderEnabled: false,
      autoResponderSubject: 'Thank you for contacting us!',
      autoResponderMessage: 'Hi {name}, we received your message regarding "{message_preview}" and our team will reach out within 24 hours.',
      webhookUrl: '',
      redirectUrl: '',
      allowAttachments: false,
    };
  }
  return {
    name: form.name || '',
    description: form.description || '',
    active: Boolean(form.active),
    honeypotEnabled: form.honeypotEnabled !== false,
    captchaProvider: form.captchaProvider || 'none',
    captchaSecret: form.captchaSecret || '',
    allowedDomains: Array.isArray(form.allowedDomains) ? form.allowedDomains : [],
    rateLimitMax: Number(form.rateLimitMax ?? 60),
    notificationEmail: form.notificationEmail || '',
    autoResponderEnabled: Boolean(form.autoResponderEnabled),
    autoResponderSubject: form.autoResponderSubject || 'Thank you for contacting us!',
    autoResponderMessage:
      form.autoResponderMessage ||
      'Hi {name}, we received your message regarding "{message_preview}" and our team will reach out within 24 hours.',
    webhookUrl: form.webhookUrl || '',
    redirectUrl: form.redirectUrl || '',
    allowAttachments: Boolean(form.allowAttachments),
  };
}

function BwSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`bw-switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="bw-switch-thumb" />
    </button>
  );
}

export default function FormSettingsView({
  forms = [],
  selectedFormId,
  onSelectForm,
  onFormUpdated,
  onNavigate,
  user,
}) {
  const activeForm = useMemo(
    () => forms.find((item) => item.id === selectedFormId) || forms[0] || null,
    [forms, selectedFormId]
  );

  const [activeTab, setActiveTab] = useState('settings');
  const [draft, setDraft] = useState(() => buildInitialDraft(activeForm));
  const [domainInput, setDomainInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [statusBanner, setStatusBanner] = useState({ type: '', text: '' });

  const [apiKeys, setApiKeys] = useState([]);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [keyBusy, setKeyBusy] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [webhookEvents, setWebhookEvents] = useState({
    newSubmission: true,
    spamBlocked: false,
    apiErrorAlerts: true,
  });

  useEffect(() => {
    setDraft(buildInitialDraft(activeForm));
    setStatusBanner({ type: '', text: '' });
  }, [activeForm]);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/api/api-keys')
      .then((res) => {
        if (!cancelled) setApiKeys(res.data.apiKeys || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeForm?.id || (activeTab !== 'submissions' && activeTab !== 'analytics')) return;
    let cancelled = false;
    setLoadingSubs(true);
    api
      .get('/api/submissions', { params: { formId: activeForm.id, limit: 25 } })
      .then((res) => {
        if (!cancelled) setSubmissions(res.data.submissions || []);
      })
      .catch(() => {
        if (!cancelled) setSubmissions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSubs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeForm?.id, activeTab]);

  const devKey = useMemo(
    () => apiKeys.find((k) => !k.revokedAt && k.environment === 'development') || null,
    [apiKeys]
  );
  const prodKey = useMemo(
    () => apiKeys.find((k) => !k.revokedAt && (k.environment === 'production' || !k.environment)) || null,
    [apiKeys]
  );

  const isDirty = useMemo(() => {
    if (!activeForm) return false;
    return JSON.stringify(draft) !== JSON.stringify(buildInitialDraft(activeForm));
  }, [draft, activeForm]);

  function updateDraft(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function handleAddDomain(e) {
    e?.preventDefault();
    const cleaned = domainInput.trim().replace(/\/+$/, '');
    if (!cleaned) return;
    if (!draft.allowedDomains.includes(cleaned)) {
      updateDraft('allowedDomains', [...draft.allowedDomains, cleaned]);
    }
    setDomainInput('');
  }

  function handleRemoveDomain(domain) {
    updateDraft(
      'allowedDomains',
      draft.allowedDomains.filter((d) => d !== domain)
    );
  }

  function handleDiscard() {
    setDraft(buildInitialDraft(activeForm));
    setStatusBanner({ type: 'info', text: 'Reverted unsaved changes.' });
  }

  async function handleSave() {
    if (!activeForm) return;
    setSaving(true);
    setStatusBanner({ type: '', text: '' });
    try {
      const payload = {
        name: draft.name.trim() || activeForm.name,
        description: draft.description,
        active: draft.active,
        honeypotEnabled: draft.honeypotEnabled,
        captchaProvider: draft.captchaProvider,
        captchaSecret: draft.captchaSecret,
        allowedDomains: draft.allowedDomains,
        rateLimitMax: Number(draft.rateLimitMax) || 60,
        notificationEmail: draft.notificationEmail.trim() || null,
        autoResponderEnabled: draft.autoResponderEnabled,
        autoResponderSubject: draft.autoResponderSubject,
        autoResponderMessage: draft.autoResponderMessage,
        webhookUrl: draft.webhookUrl.trim() || null,
        redirectUrl: draft.redirectUrl.trim() || null,
        allowAttachments: draft.allowAttachments,
      };
      const res = await api.patch(`/api/forms/${activeForm.id}`, payload);
      if (res.data?.form && onFormUpdated) {
        onFormUpdated(res.data.form);
      }
      setStatusBanner({ type: 'success', text: 'Form settings saved and live.' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save form settings.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWebhook() {
    if (!activeForm) return;
    setTestingWebhook(true);
    setStatusBanner({ type: '', text: '' });
    try {
      const res = await api.post(`/api/forms/${activeForm.id}/test-webhook`, {
        webhookUrl: draft.webhookUrl.trim(),
      });
      setStatusBanner({
        type: 'success',
        text: res.data?.message || 'Test webhook delivered successfully.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || 'Webhook delivery failed.',
      });
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleRotateOrCreateKey(env, existingKey) {
    setKeyBusy(env);
    setStatusBanner({ type: '', text: '' });
    try {
      if (existingKey) {
        const res = await api.post(`/api/api-keys/${existingKey.id}/rotate`);
        if (res.data?.apiKey) {
          setApiKeys((prev) => [
            res.data.apiKey,
            ...prev.map((k) => (k.id === existingKey.id ? { ...k, revokedAt: new Date().toISOString() } : k)),
          ]);
          setRevealedKeys((prev) => ({ ...prev, [env]: res.data.key }));
        }
        setStatusBanner({ type: 'success', text: `Rotated ${env} key. Copy it now before leaving.` });
      } else {
        const res = await api.post('/api/api-keys', {
          name: env === 'development' ? 'Development Key' : 'Production Key',
          environment: env,
        });
        if (res.data?.apiKey) {
          setApiKeys((prev) => [res.data.apiKey, ...prev]);
          setRevealedKeys((prev) => ({ ...prev, [env]: res.data.key }));
        }
        setStatusBanner({ type: 'success', text: `Created ${env} key.` });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || `Failed to update ${env} key.`,
      });
    } finally {
      setKeyBusy('');
    }
  }

  function handleCopyValue(id, val) {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1500);
  }

  const webhookKind = useMemo(() => {
    const url = (draft.webhookUrl || '').toLowerCase();
    if (url.includes('hooks.slack.com')) return 'slack';
    if (url.includes('discord.com/api/webhooks')) return 'discord';
    if (url.startsWith('http')) return 'custom';
    return 'none';
  }, [draft.webhookUrl]);

  if (!activeForm) {
    return (
      <section className="settings-shell">
        <div className="panel" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginBottom: 8 }}>No forms available yet</h2>
          <p className="muted" style={{ marginBottom: 20 }}>
            Create a form first to configure spam protection, notifications, webhooks, and access keys.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('forms')}>
            Go to Forms
          </button>
        </div>
      </section>
    );
  }

  const totalSubmissions = Number(activeForm.submissionsCount || 0);
  const spamCount = Number(activeForm.spamCount || 0);
  const validSubmissions = Math.max(0, totalSubmissions - spamCount);
  const avgLatency =
    submissions.length > 0
      ? Math.round(
          submissions.reduce((acc, s) => acc + Number(s.latencyMs || 0), 0) / submissions.length
        )
      : 0;

  return (
    <section className="settings-shell">
      <div className="settings-topbar">
        <div className="settings-breadcrumb-row">
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => onNavigate('forms')}
          >
            Forms
          </button>
          <span className="breadcrumb-sep">/</span>
          {forms.length > 1 ? (
            <select
              className="breadcrumb-form-select"
              value={activeForm.id}
              onChange={(e) => onSelectForm?.(e.target.value)}
              aria-label="Select form"
            >
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="breadcrumb-current">{activeForm.name}</span>
          )}
          <span className="breadcrumb-sep">/</span>
          <strong className="breadcrumb-strong">Settings &amp; Integrations</strong>
          <span className={`status-pill-bw ${draft.active ? 'is-live' : ''}`}>
            <span className="status-dot-bw" />
            {draft.active ? 'Live & Active' : 'Paused'}
          </span>
        </div>

        <div className="settings-topbar-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleDiscard}
            disabled={!isDirty || saving}
          >
            Discard
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onNavigate('integration')}
          >
            Docs
          </button>
        </div>
      </div>

      <div className="settings-header-block">
        <h1 className="settings-page-title">
          Form Settings &amp; Integrations: {draft.name || activeForm.name}
        </h1>
        <div className="settings-tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`settings-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {statusBanner.text && (
        <div className={`settings-banner is-${statusBanner.type || 'info'}`}>
          <span>{statusBanner.text}</span>
          <button
            type="button"
            className="settings-banner-close"
            onClick={() => setStatusBanner({ type: '', text: '' })}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="settings-grid-2x2">
          {/* Card 1: Security & Spam Protection */}
          <div className="settings-card">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <h2 className="settings-card-title">Security &amp; Spam Protection</h2>
                <p className="settings-card-sub">Prevent spam and unauthorized form submissions.</p>
              </div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-label">Honeypot Field Protection</div>
                <div className="settings-hint">Hidden field that catches automated spam bots.</div>
              </div>
              <BwSwitch
                checked={draft.honeypotEnabled}
                onChange={(val) => updateDraft('honeypotEnabled', val)}
                label="Toggle Honeypot Field Protection"
              />
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-label">CAPTCHA / Cloudflare Turnstile</div>
                <div className="settings-hint">
                  {draft.captchaProvider === 'none'
                    ? 'Enable reCAPTCHA v2/v3 or Cloudflare Turnstile.'
                    : `Provider: ${draft.captchaProvider}`}
                </div>
              </div>
              <div className="settings-inline-controls">
                <span className="bw-status-chip">
                  {draft.captchaProvider === 'none' ? 'Off' : 'Connected'}
                </span>
                <BwSwitch
                  checked={draft.captchaProvider !== 'none'}
                  onChange={(on) =>
                    updateDraft('captchaProvider', on ? 'turnstile' : 'none')
                  }
                  label="Toggle CAPTCHA protection"
                />
              </div>
            </div>

            {draft.captchaProvider !== 'none' && (
              <div className="settings-subpanel">
                <div className="settings-two-col">
                  <label className="settings-field">
                    <span>Provider</span>
                    <select
                      value={draft.captchaProvider}
                      onChange={(e) => updateDraft('captchaProvider', e.target.value)}
                    >
                      <option value="turnstile">Cloudflare Turnstile</option>
                      <option value="recaptcha">Google reCAPTCHA</option>
                    </select>
                  </label>
                  <label className="settings-field">
                    <span>Secret Key</span>
                    <input
                      type="password"
                      placeholder="0x4AAAAAA..."
                      value={draft.captchaSecret}
                      onChange={(e) => updateDraft('captchaSecret', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="settings-block">
              <div className="settings-label">Allowed Domains (CORS Whitelist)</div>
              <div className="domain-chips">
                {draft.allowedDomains.length === 0 ? (
                  <span className="domain-empty">All domains allowed (no CORS restriction)</span>
                ) : (
                  draft.allowedDomains.map((domain) => (
                    <span key={domain} className="domain-chip">
                      {domain}
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(domain)}
                        aria-label={`Remove ${domain}`}
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
              <form className="domain-add-row" onSubmit={handleAddDomain}>
                <input
                  type="text"
                  placeholder="+ Add domain (e.g., https://mysite.com)"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                />
                <button type="submit" className="btn btn-outline btn-sm">
                  Add
                </button>
              </form>
            </div>

            <div className="settings-block">
              <div className="settings-row-compact">
                <div>
                  <div className="settings-label">Rate Limit per Hour</div>
                  <div className="settings-hint">
                    Max {draft.rateLimitMax} submissions per hour per IP
                  </div>
                </div>
                <strong className="rate-readout">{draft.rateLimitMax} / hr</strong>
              </div>
              <div className="slider-wrap">
                <input
                  type="range"
                  min={5}
                  max={300}
                  step={5}
                  value={draft.rateLimitMax}
                  onChange={(e) => updateDraft('rateLimitMax', Number(e.target.value))}
                  aria-label="Rate limit per hour"
                />
                <div className="slider-scale">
                  <span>Min 5</span>
                  <span>Max 300</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Notifications & Auto-Responder */}
          <div className="settings-card">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <div>
                <h2 className="settings-card-title">Notifications &amp; Auto-Responder</h2>
                <p className="settings-card-sub">Alert your team and reply to respondents instantly.</p>
              </div>
            </div>

            <div className="settings-block">
              <label className="settings-field">
                <span>Notification Email</span>
                <div className="input-with-tag">
                  <input
                    type="email"
                    placeholder={user?.email || 'owner@yourdomain.com'}
                    value={draft.notificationEmail}
                    onChange={(e) => updateDraft('notificationEmail', e.target.value)}
                  />
                  <span className="bw-status-chip">
                    {draft.notificationEmail ? 'Verified' : 'Account Default'}
                  </span>
                </div>
              </label>
              <div className="settings-hint">Receive an email alert for every valid form submission.</div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-label">Auto-Responder Email</div>
                <div className="settings-hint">Automatically thank the sender upon submission.</div>
              </div>
              <BwSwitch
                checked={draft.autoResponderEnabled}
                onChange={(val) => updateDraft('autoResponderEnabled', val)}
                label="Toggle Auto-Responder Email"
              />
            </div>

            <div className="settings-block">
              <label className="settings-field">
                <span>Subject</span>
                <input
                  type="text"
                  value={draft.autoResponderSubject}
                  onChange={(e) => updateDraft('autoResponderSubject', e.target.value)}
                  placeholder="Thank you for contacting us!"
                />
              </label>
            </div>

            <div className="settings-block">
              <label className="settings-field">
                <span>Body Template</span>
                <textarea
                  rows={3}
                  value={draft.autoResponderMessage}
                  onChange={(e) => updateDraft('autoResponderMessage', e.target.value)}
                />
              </label>
              <div className="settings-hint">
                Supports placeholders: <code>{'{name}'}</code> and <code>{'{message_preview}'}</code>.
              </div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-label">Send Copy to Submitter</div>
                <div className="settings-hint">Delivers confirmation when an email field is present.</div>
              </div>
              <BwSwitch
                checked={draft.autoResponderEnabled}
                onChange={(val) => updateDraft('autoResponderEnabled', val)}
                label="Send Copy to Submitter"
              />
            </div>
          </div>

          {/* Card 3: Webhooks & Third-Party Integrations */}
          <div className="settings-card">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <div>
                <h2 className="settings-card-title">Webhooks &amp; File Uploads</h2>
                <p className="settings-card-sub">
                  Push submissions to Slack, Discord, Zapier, or enable S3 file attachments.
                </p>
              </div>
            </div>

            <div className="integration-status-grid">
              <div className="integration-mini-item">
                <div>
                  <div className="settings-label">Slack Integration</div>
                  <div className="settings-hint">
                    {webhookKind === 'slack' ? 'Slack webhook configured' : 'Paste hooks.slack.com URL'}
                  </div>
                </div>
                <span className="bw-status-chip">
                  {webhookKind === 'slack' ? 'Connected' : 'Ready'}
                </span>
              </div>
              <div className="integration-mini-item">
                <div>
                  <div className="settings-label">Discord Webhook</div>
                  <div className="settings-hint">
                    {webhookKind === 'discord' ? 'Discord webhook configured' : 'Paste discord.com webhook'}
                  </div>
                </div>
                <span className="bw-status-chip">
                  {webhookKind === 'discord' ? 'Connected' : 'Ready'}
                </span>
              </div>
            </div>

            <div className="settings-block">
              <label className="settings-field">
                <span>Target Webhook URL</span>
                <div className="webhook-test-row">
                  <input
                    type="url"
                    placeholder="https://hooks.slack.com/services/..."
                    value={draft.webhookUrl}
                    onChange={(e) => updateDraft('webhookUrl', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleTestWebhook}
                    disabled={testingWebhook || !draft.webhookUrl.trim()}
                  >
                    {testingWebhook ? 'Testing...' : 'Test Webhook'}
                  </button>
                </div>
              </label>
            </div>

            <div className="settings-block">
              <div className="settings-label" style={{ marginBottom: 8 }}>Events</div>
              <div className="events-check-row">
                <label className="bw-checkbox">
                  <input
                    type="checkbox"
                    checked={webhookEvents.newSubmission}
                    onChange={(e) =>
                      setWebhookEvents((prev) => ({ ...prev, newSubmission: e.target.checked }))
                    }
                  />
                  <span>New Submission</span>
                </label>
                <label className="bw-checkbox">
                  <input
                    type="checkbox"
                    checked={webhookEvents.spamBlocked}
                    onChange={(e) =>
                      setWebhookEvents((prev) => ({ ...prev, spamBlocked: e.target.checked }))
                    }
                  />
                  <span>Spam Blocked</span>
                </label>
                <label className="bw-checkbox">
                  <input
                    type="checkbox"
                    checked={webhookEvents.apiErrorAlerts}
                    onChange={(e) =>
                      setWebhookEvents((prev) => ({ ...prev, apiErrorAlerts: e.target.checked }))
                    }
                  />
                  <span>API Error Alerts</span>
                </label>
              </div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-label">File Upload Attachments (AWS S3 / Local)</div>
                <div className="settings-hint">Allow visitors to attach PDFs, resumes, or images (max 10 MB).</div>
              </div>
              <BwSwitch
                checked={draft.allowAttachments}
                onChange={(val) => updateDraft('allowAttachments', val)}
                label="Toggle File Upload Attachments"
              />
            </div>
          </div>

          {/* Card 4: Access Keys & Custom Redirects */}
          <div className="settings-card">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                </svg>
              </div>
              <div>
                <h2 className="settings-card-title">Access Keys &amp; Custom Redirects</h2>
                <p className="settings-card-sub">Manage API credentials and post-submission behavior.</p>
              </div>
            </div>

            <div className="settings-block">
              <div className="key-label-row">
                <span className="settings-label">Development Key</span>
                <span className="bw-env-tag">test_env</span>
              </div>
              <div className="key-inline-row">
                <code className="key-display-box">
                  {revealedKeys.development
                    ? revealedKeys.development
                    : devKey
                    ? `${devKey.prefix}••••••••••••••••`
                    : 'No active development key'}
                </code>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    handleCopyValue(
                      'dev',
                      revealedKeys.development || (devKey ? devKey.prefix : '')
                    )
                  }
                  disabled={!devKey && !revealedKeys.development}
                >
                  {copiedId === 'dev' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleRotateOrCreateKey('development', devKey)}
                  disabled={keyBusy === 'development'}
                >
                  {keyBusy === 'development'
                    ? 'Working...'
                    : devKey
                    ? 'Regenerate'
                    : 'Generate'}
                </button>
              </div>
            </div>

            <div className="settings-block">
              <div className="key-label-row">
                <span className="settings-label">Production Key</span>
                <span className="bw-env-tag is-solid">live_env</span>
              </div>
              <div className="key-inline-row">
                <code className="key-display-box">
                  {revealedKeys.production
                    ? revealedKeys.production
                    : prodKey
                    ? `${prodKey.prefix}••••••••••••••••`
                    : 'No active production key'}
                </code>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    handleCopyValue(
                      'prod',
                      revealedKeys.production || (prodKey ? prodKey.prefix : '')
                    )
                  }
                  disabled={!prodKey && !revealedKeys.production}
                >
                  {copiedId === 'prod' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleRotateOrCreateKey('production', prodKey)}
                  disabled={keyBusy === 'production'}
                >
                  {keyBusy === 'production'
                    ? 'Working...'
                    : prodKey
                    ? 'Regenerate'
                    : 'Generate'}
                </button>
              </div>
            </div>

            <div className="settings-block">
              <label className="settings-field">
                <span>Custom Redirect URL (Post-Submission)</span>
                <input
                  type="url"
                  placeholder="https://mysite.com/thank-you"
                  value={draft.redirectUrl}
                  onChange={(e) => updateDraft('redirectUrl', e.target.value)}
                />
              </label>
              <div className="settings-hint">
                Leave blank to return a standard JSON success response.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'general' && (
        <div className="settings-card">
          <div className="settings-card-head">
            <div>
              <h2 className="settings-card-title">General Form Details</h2>
              <p className="settings-card-sub">Configure display name, description, and active status.</p>
            </div>
          </div>
          <div className="settings-two-col">
            <label className="settings-field">
              <span>Form Name</span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => updateDraft('name', e.target.value)}
              />
            </label>
            <label className="settings-field">
              <span>Public Slug</span>
              <input type="text" value={activeForm.slug} disabled />
            </label>
          </div>
          <div className="settings-block" style={{ marginTop: 14 }}>
            <label className="settings-field">
              <span>Description</span>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => updateDraft('description', e.target.value)}
                placeholder="Describe where this form is embedded or what it collects."
              />
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">Accepting Submissions</div>
              <div className="settings-hint">Pause to reject incoming submissions without deleting the form.</div>
            </div>
            <BwSwitch
              checked={draft.active}
              onChange={(val) => updateDraft('active', val)}
              label="Toggle accepting submissions"
            />
          </div>
        </div>
      )}

      {activeTab === 'submissions' && (
        <div className="settings-card">
          <div className="settings-card-head" style={{ justifyContent: 'space-between' }}>
            <div>
              <h2 className="settings-card-title">Recent Submissions for {activeForm.name}</h2>
              <p className="settings-card-sub">Latest 25 entries captured by this endpoint.</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigate('submissions')}
            >
              Open Full Log
            </button>
          </div>
          {loadingSubs ? (
            <p className="muted">Loading submissions...</p>
          ) : submissions.length === 0 ? (
            <p className="muted">No submissions recorded for this form yet.</p>
          ) : (
            <div className="settings-table-wrap">
              <table className="submissions-table">
                <thead>
                  <tr>
                    <th>Sender</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Latency</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((item) => (
                    <tr key={item.id}>
                      <td>{item.data?.name || 'Anonymous'}</td>
                      <td>{item.data?.email || '—'}</td>
                      <td>
                        <span className="bw-status-chip">
                          {item.isSpam ? 'Spam' : 'Valid'}
                        </span>
                      </td>
                      <td>{item.latencyMs ? `${item.latencyMs} ms` : '—'}</td>
                      <td>{new Date(item.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'webhooks' && (
        <div className="settings-card">
          <div className="settings-card-head">
            <div>
              <h2 className="settings-card-title">Webhook Delivery Configuration</h2>
              <p className="settings-card-sub">
                Send real-time JSON payloads to Slack, Discord, Zapier, or any HTTPS endpoint.
              </p>
            </div>
          </div>
          <div className="settings-block">
            <label className="settings-field">
              <span>Target Webhook URL</span>
              <div className="webhook-test-row">
                <input
                  type="url"
                  placeholder="https://hooks.slack.com/services/..."
                  value={draft.webhookUrl}
                  onChange={(e) => updateDraft('webhookUrl', e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleTestWebhook}
                  disabled={testingWebhook || !draft.webhookUrl.trim()}
                >
                  {testingWebhook ? 'Testing...' : 'Test Webhook'}
                </button>
              </div>
            </label>
          </div>
          <div className="settings-block">
            <div className="settings-label" style={{ marginBottom: 6 }}>Sample Payload</div>
            <pre className="bw-code-block">
{JSON.stringify(
  {
    event: 'submission.created',
    formId: activeForm.id,
    formName: activeForm.name,
    data: { name: 'Jane Doe', email: 'jane@example.com', message: 'Hello!' },
  },
  null,
  2
)}
            </pre>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="settings-card">
          <div className="settings-card-head" style={{ justifyContent: 'space-between' }}>
            <div>
              <h2 className="settings-card-title">Form Analytics &amp; Funnel Metrics</h2>
              <p className="settings-card-sub">Conversion quality, spam blocks, and average processing latency.</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigate('dashboard')}
            >
              Open Full Analytics
            </button>
          </div>
          <div className="analytics-kpi-grid">
            <div className="analytics-kpi-box">
              <span className="settings-hint">Valid Submissions</span>
              <strong>{validSubmissions}</strong>
            </div>
            <div className="analytics-kpi-box">
              <span className="settings-hint">Spam Blocked</span>
              <strong>{spamCount}</strong>
            </div>
            <div className="analytics-kpi-box">
              <span className="settings-hint">Avg Latency</span>
              <strong>{avgLatency} ms</strong>
            </div>
            <div className="analytics-kpi-box">
              <span className="settings-hint">Rate Limit</span>
              <strong>{draft.rateLimitMax} / hr</strong>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
