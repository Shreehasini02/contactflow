import React, { useEffect, useRef, useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import { api, extractApiError } from './api.js';
import { formTemplates } from './formTemplates.js';

export function PreviewDialog({ title, onClose, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={dialogRef} className="preview-dialog" aria-labelledby="dialog-title" onCancel={onClose}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="close-button" onClick={onClose} aria-label="Close dialog">×</button>
      </div>
      {children}
    </dialog>
  );
}

export default function FormsPreview({
  user,
  forms,
  setForms,
  formsLoading = false,
  formsError = '',
  onReloadForms,
  createdBanner = null,
  onDismissBanner,
  onTemplateCreated,
  onOpenIntegration,
  onOpenSettings,
  onNavigate,
  onLogout,
}) {
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  function shareUrlFor(formId) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/f/${formId}`;
  }

  async function copyShareLink(formId) {
    try {
      await navigator.clipboard.writeText(shareUrlFor(formId));
      setCopiedId(formId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  async function saveForm(event) {
    event.preventDefault();
    setActionError('');
    setFieldErrors({});

    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    const notificationEmail = String(data.get('notificationEmail') ?? '').trim();
    const honeypotEnabled = data.get('honeypotEnabled') === 'on';
    const captchaProvider = String(data.get('captchaProvider') ?? '').trim() || null;
    const captchaSecretRaw = String(data.get('captchaSecret') ?? '').trim();
    const allowedDomains = String(data.get('allowedDomains') ?? '').trim();
    const rateLimitRaw = String(data.get('rateLimitMax') ?? '').trim();
    const autoResponderEnabled = data.get('autoResponderEnabled') === 'on';
    const autoResponderSubject = String(data.get('autoResponderSubject') ?? '').trim();
    const autoResponderMessage = String(data.get('autoResponderMessage') ?? '').trim();
    const webhookUrl = String(data.get('webhookUrl') ?? '').trim();
    const redirectUrl = String(data.get('redirectUrl') ?? '').trim();
    const allowAttachments = data.get('allowAttachments') === 'on';

    if (!name) {
      setFieldErrors({ name: 'Form name is required.' });
      return;
    }

    const payload = {
      name,
      description,
      notificationEmail,
      honeypotEnabled,
      captchaProvider,
      allowedDomains,
      rateLimitMax: rateLimitRaw ? Number(rateLimitRaw) : null,
      autoResponderEnabled,
      autoResponderSubject,
      autoResponderMessage,
      webhookUrl,
      redirectUrl,
      allowAttachments,
    };

    if (captchaSecretRaw) {
      payload.captchaSecret = captchaSecretRaw;
    } else if (!captchaProvider) {
      payload.captchaSecret = null;
    }

    setSaving(true);
    try {
      if (dialog.type === 'edit') {
        const { data: result } = await api.patch(`/api/forms/${dialog.form.id}`, payload);
        setForms((current) => current.map((form) => (form.id === result.form.id ? result.form : form)));
      } else {
        const { data: result } = await api.post('/api/forms', payload);
        setForms((current) => [result.form, ...current]);
      }
      setDialog(null);
    } catch (err) {
      const parsed = extractApiError(err, 'Could not save the form.');
      setActionError(parsed.message);
      setFieldErrors(parsed.details);
    } finally {
      setSaving(false);
    }
  }

  async function toggleForm(form) {
    setActionError('');
    setBusyId(form.id);
    try {
      const { data: result } = await api.patch(`/api/forms/${form.id}`, { active: !form.active });
      setForms((current) => current.map((item) => (item.id === result.form.id ? result.form : item)));
    } catch (err) {
      setActionError(extractApiError(err, 'Could not update form status.').message);
    } finally {
      setBusyId(null);
    }
  }

  async function deleteForm(id) {
    setActionError('');
    setSaving(true);
    try {
      await api.delete(`/api/forms/${id}`);
      setForms((current) => current.filter((form) => form.id !== id));
      setDialog(null);
    } catch (err) {
      setActionError(extractApiError(err, 'Could not delete the form.').message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="forms" user={user} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="forms-title">
        <div className="workspace-header">
          <div>
            <div className="eyebrow">WORKSPACE</div>
            <h1 id="forms-title">Forms</h1>
            <p className="intro">Organize the forms in your workspace or start from a template.</p>
          </div>
          <div className="header-actions">
            <button type="button" className="secondary-button" onClick={() => openDialog({ type: 'templates' })}>From template</button>
            <button type="button" className="primary-button" onClick={() => openDialog({ type: 'create' })}>+ New form</button>
          </div>
        </div>
        <p className="local-note" role="status">Forms are saved to your PostgreSQL database.</p>
        {createdBanner && (
          <div className="template-ready-banner" role="status">
            <div className="template-ready-copy">
              <strong>✓ Your “{createdBanner.form.name}” form is live — no code needed</strong>
              <code className="template-endpoint-code">{shareUrlFor(createdBanner.form.id)}</code>
            </div>
            <div className="template-ready-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => onNavigate('publicForm', createdBanner.form.id)}
              >
                Open live form →
              </button>
              <button type="button" className="secondary-button" onClick={() => copyShareLink(createdBanner.form.id)}>
                {copiedId === createdBanner.form.id ? 'Copied link!' : 'Copy share link'}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => onOpenIntegration?.(createdBanner.form, createdBanner.templateId)}
              >
                Get code
              </button>
              {onDismissBanner && (
                <button type="button" className="close-button" onClick={onDismissBanner} aria-label="Dismiss banner">×</button>
              )}
            </div>
          </div>
        )}
        {(formsError || actionError) && !dialog && (
          <div className="form-error" role="alert">
            {formsError || actionError}
            {formsError && onReloadForms && (
              <button type="button" className="inline-retry" onClick={onReloadForms}>Retry</button>
            )}
          </div>
        )}
        <div className="forms-list">
          {formsLoading ? (
            <div className="empty-state" role="status"><p>Loading forms…</p></div>
          ) : forms.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">▤</div>
              <h2>No forms yet</h2>
              <p>Create a blank form or pick a template for shopping, payments, registrations, applications, or real estate.</p>
              <div className="empty-actions">
                <button type="button" className="primary-button" onClick={() => openDialog({ type: 'create' })}>Create a form</button>
                <button type="button" className="secondary-button" onClick={() => openDialog({ type: 'templates' })}>Browse templates</button>
              </div>
            </div>
          ) : forms.map((form) => (
            <article className="form-row" key={form.id}>
              <div className="row-details">
                <h2>{form.name}</h2>
                {form.description && <p>{form.description}</p>}
                <p className="row-meta">
                  {form.submissionCount ?? 0} {(form.submissionCount ?? 0) === 1 ? 'submission' : 'submissions'}
                  {form.spamCount > 0 ? ` · ${form.spamCount} spam blocked` : ''}
                  {form.notificationEmail ? ` · Alerts → ${form.notificationEmail}` : ''}
                  {form.webhookUrl ? ' · Webhook' : ''}
                  {form.captchaProvider ? ` · ${form.captchaProvider === 'turnstile' ? 'Turnstile' : 'reCAPTCHA'}` : ''}
                  {form.allowAttachments ? ' · Attachments' : ''}
                  {form.rateLimitMax ? ` · Max ${form.rateLimitMax}/hr` : ''}
                </p>
              </div>
              <span className={`form-badge ${form.active ? 'active' : ''}`}>{form.active ? 'Active' : 'Inactive'}</span>
              <div className="row-actions">
                <button type="button" onClick={() => onNavigate('publicForm', form.id)}>Open form</button>
                <button type="button" onClick={() => copyShareLink(form.id)}>
                  {copiedId === form.id ? 'Copied!' : 'Copy link'}
                </button>
                {onOpenSettings && (
                  <button type="button" onClick={() => onOpenSettings(form)}>Settings</button>
                )}
                {onOpenIntegration && (
                  <button type="button" onClick={() => onOpenIntegration(form)}>Get code</button>
                )}
                <button type="button" onClick={() => openDialog({ type: 'edit', form })} disabled={busyId === form.id}>Edit</button>
                <button type="button" onClick={() => toggleForm(form)} disabled={busyId === form.id}>
                  {busyId === form.id ? 'Updating…' : (form.active ? 'Deactivate' : 'Activate')}
                </button>
                <button type="button" onClick={() => openDialog({ type: 'delete', form })} disabled={busyId === form.id}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      </section>
      {dialog?.type === 'templates' && (
        <PreviewDialog title="Choose a form template" onClose={() => !saving && setDialog(null)}>
          {actionError && <p className="form-error" role="alert">{actionError}</p>}
          <div className="dialog-template-list">
            {formTemplates.map((template) => (
              <article className="dialog-template-item" key={template.id}>
                <div>
                  <span className="template-category">{template.category}</span>
                  <h3>{template.name}</h3>
                  <p>{template.description}</p>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  disabled={saving}
                  onClick={() => createFromTemplate(template)}
                >
                  {saving ? 'Creating…' : 'Use'}
                </button>
              </article>
            ))}
          </div>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setDialog(null)} disabled={saving}>Close</button>
          </div>
        </PreviewDialog>
      )}
      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <PreviewDialog title={dialog.type === 'edit' ? 'Edit form' : 'Create a form'} onClose={() => !saving && setDialog(null)}>
          {actionError && <p className="form-error" role="alert">{actionError}</p>}
          <form className="dialog-form" onSubmit={saveForm} noValidate>
            <label>
              Form name
              <input
                name="name"
                defaultValue={dialog.form?.name ?? ''}
                required
                maxLength={100}
                autoFocus
                placeholder="e.g. Website contact"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name && <span className="field-error" role="alert">{fieldErrors.name}</span>}
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={dialog.form?.description ?? ''}
                maxLength={500}
                placeholder="What is this form for?"
                rows={2}
                aria-invalid={Boolean(fieldErrors.description)}
              />
              {fieldErrors.description && <span className="field-error" role="alert">{fieldErrors.description}</span>}
            </label>

            <details className="form-settings-group">
              <summary>Notifications, auto-responder & webhooks</summary>
              <div className="form-settings-body">
                <label>
                  Notification email (optional)
                  <input
                    type="email"
                    name="notificationEmail"
                    defaultValue={dialog.form?.notificationEmail ?? ''}
                    placeholder={`Defaults to ${user?.email ?? 'your account email'}`}
                  />
                  {fieldErrors.notificationEmail && <span className="field-error" role="alert">{fieldErrors.notificationEmail}</span>}
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    name="autoResponderEnabled"
                    defaultChecked={Boolean(dialog.form?.autoResponderEnabled)}
                  />
                  Send auto-responder confirmation email to visitor
                </label>
                <label>
                  Auto-responder subject
                  <input
                    type="text"
                    name="autoResponderSubject"
                    defaultValue={dialog.form?.autoResponderSubject ?? ''}
                    placeholder="Thank you for reaching out!"
                    maxLength={200}
                  />
                </label>
                <label>
                  Auto-responder message
                  <textarea
                    name="autoResponderMessage"
                    defaultValue={dialog.form?.autoResponderMessage ?? ''}
                    placeholder="We received your message and will reply soon."
                    rows={2}
                    maxLength={2000}
                  />
                </label>
                <label>
                  Webhook URL (Discord, Slack, or custom JSON)
                  <input
                    type="url"
                    name="webhookUrl"
                    defaultValue={dialog.form?.webhookUrl ?? ''}
                    placeholder="https://discord.com/api/webhooks/... or https://hooks.slack.com/..."
                  />
                  {fieldErrors.webhookUrl && <span className="field-error" role="alert">{fieldErrors.webhookUrl}</span>}
                </label>
              </div>
            </details>

            <details className="form-settings-group">
              <summary>Security, spam protection & rate limiting</summary>
              <div className="form-settings-body">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    name="honeypotEnabled"
                    defaultChecked={dialog.form?.honeypotEnabled ?? true}
                  />
                  Enable hidden honeypot (_gotcha) spam filter
                </label>
                <label>
                  CAPTCHA provider
                  <select name="captchaProvider" defaultValue={dialog.form?.captchaProvider ?? ''}>
                    <option value="">None</option>
                    <option value="recaptcha">Google reCAPTCHA</option>
                    <option value="turnstile">Cloudflare Turnstile</option>
                  </select>
                </label>
                <label>
                  CAPTCHA secret key
                  <input
                    type="password"
                    name="captchaSecret"
                    defaultValue=""
                    placeholder={dialog.form?.hasCaptchaSecret ? 'Configured (leave blank to keep)' : 'Paste server secret key'}
                    maxLength={255}
                  />
                </label>
                <label>
                  Allowed domains (CORS whitelist, comma-separated)
                  <input
                    type="text"
                    name="allowedDomains"
                    defaultValue={(dialog.form?.allowedDomains ?? []).join(', ')}
                    placeholder="example.com, *.example.com (blank allows all)"
                  />
                </label>
                <label>
                  Per-IP hourly rate limit
                  <input
                    type="number"
                    name="rateLimitMax"
                    min={1}
                    max={10000}
                    defaultValue={dialog.form?.rateLimitMax ?? ''}
                    placeholder="e.g. 5 (blank uses global limit)"
                  />
                  {fieldErrors.rateLimitMax && <span className="field-error" role="alert">{fieldErrors.rateLimitMax}</span>}
                </label>
              </div>
            </details>

            <details className="form-settings-group">
              <summary>File uploads & custom redirect</summary>
              <div className="form-settings-body">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    name="allowAttachments"
                    defaultChecked={Boolean(dialog.form?.allowAttachments)}
                  />
                  Allow file attachments (AWS S3 / local storage, max 5 files × 5 MB)
                </label>
                <label>
                  Custom redirect URL (for HTML form posts)
                  <input
                    type="text"
                    name="redirectUrl"
                    defaultValue={dialog.form?.redirectUrl ?? ''}
                    placeholder="/thank-you or https://example.com/thanks"
                  />
                  {fieldErrors.redirectUrl && <span className="field-error" role="alert">{fieldErrors.redirectUrl}</span>}
                </label>
              </div>
            </details>
            <div className="dialog-actions">
              <button type="button" className="secondary-button" onClick={() => setDialog(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? 'Saving…' : (dialog.type === 'edit' ? 'Save changes' : 'Create form')}
              </button>
            </div>
          </form>
        </PreviewDialog>
      )}
      {dialog?.type === 'delete' && (
        <PreviewDialog title="Delete form?" onClose={() => !saving && setDialog(null)}>
          {actionError && <p className="form-error" role="alert">{actionError}</p>}
          <p className="dialog-description">Permanently delete “{dialog.form.name}” and all of its submissions?</p>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setDialog(null)} disabled={saving}>Cancel</button>
            <button type="button" className="delete-button" onClick={() => deleteForm(dialog.form.id)} disabled={saving}>
              {saving ? 'Deleting…' : 'Delete form'}
            </button>
          </div>
        </PreviewDialog>
      )}
    </main>
  );
}


