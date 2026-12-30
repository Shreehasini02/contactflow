import React, { useEffect, useState } from 'react';
import { api, extractApiError } from './api.js';
import { findTemplateById, findTemplateForForm } from './formTemplates.js';

const defaultFields = [
  { key: 'name', label: 'Full name', type: 'text', placeholder: 'Your name' },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
  { key: 'message', label: 'Message', type: 'textarea', placeholder: 'Your message' },
];

export default function PublicFormPage({ formId, formTemplateMap = {}, onNavigate }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [values, setValues] = useState({});
  const [files, setFiles] = useState([]);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setSubmitted(false);

    api.get(`/api/public/forms/${encodeURIComponent(formId)}`)
      .then(({ data }) => {
        if (active) setForm(data.form);
      })
      .catch((err) => {
        if (active) setLoadError(extractApiError(err, 'This form could not be found.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [formId]);

  const queryTemplateId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('t')
    : '';
  const matchedTemplate = (queryTemplateId ? findTemplateById(queryTemplateId) : null)
    ?? findTemplateForForm(form, formTemplateMap);

  const fields = matchedTemplate ? matchedTemplate.fields : defaultFields;
  const submitLabel = matchedTemplate?.submitLabel || 'Send message';

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form || !form.active) return;
    setSubmitError('');

    const payload = {};
    for (const field of fields) {
      const value = (values[field.key] ?? '').trim();
      if (value) payload[field.key] = value;
    }

    if (honeypot.trim()) {
      payload._gotcha = honeypot;
    }

    if (Object.keys(payload).length === 0 && files.length === 0) {
      setSubmitError('Please fill in at least one field before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      if (form.allowAttachments && files.length > 0) {
        const multipart = new FormData();
        for (const [key, value] of Object.entries(payload)) {
          multipart.append(key, String(value));
        }
        for (const file of files) {
          multipart.append('attachments', file);
        }
        await api.post(`/api/submit/${form.id}`, multipart, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post(`/api/submit/${form.id}`, payload);
      }
      setSubmitted(true);
      setValues({});
      setFiles([]);
    } catch (err) {
      setSubmitError(extractApiError(err, 'Could not submit the form. Please try again.').message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="public-form-shell">
      <div className="public-form-card">
        <div className="public-form-brand">
          <button type="button" className="brand brand-home" onClick={() => onNavigate('landing')}>
            <span className="brand-mark" aria-hidden="true">C</span> Contact-Flow
          </button>
        </div>

        {loading ? (
          <div className="public-form-state" role="status">
            <p>Loading form…</p>
          </div>
        ) : loadError || !form ? (
          <div className="public-form-state" role="alert">
            <h1>Form unavailable</h1>
            <p>{loadError || 'This form link is invalid or has been removed.'}</p>
            <button type="button" className="secondary-button" onClick={() => onNavigate('landing')}>
              Go to Contact-Flow
            </button>
          </div>
        ) : !form.active ? (
          <div className="public-form-state" role="status">
            <h1>{form.name}</h1>
            <p>This form is currently paused and not accepting new submissions.</p>
          </div>
        ) : submitted ? (
          <div className="public-form-state" role="status">
            <div className="public-form-check" aria-hidden="true">✓</div>
            <h1>Submission received</h1>
            <p>Thank you. Your response for <strong>{form.name}</strong> has been saved.</p>
            <button type="button" className="secondary-button" onClick={() => setSubmitted(false)}>
              Submit another response
            </button>
          </div>
        ) : (
          <>
            <div className="eyebrow">HOSTED FORM</div>
            <h1 className="public-form-title">{form.name}</h1>
            {form.description && <p className="intro">{form.description}</p>}
            {matchedTemplate?.note && (
              <p className="template-note" role="note">{matchedTemplate.note}</p>
            )}
            {submitError && <p className="form-error" role="alert">{submitError}</p>}

            <form className="dialog-form" onSubmit={handleSubmit}>
              {fields.map((field) => (
                <label key={field.key}>
                  {field.label}
                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={values[field.key] ?? ''}
                      onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      placeholder={field.placeholder}
                      required={field.key === 'name' || field.key === 'email'}
                    />
                  ) : (
                    <input
                      type={field.type}
                      value={values[field.key] ?? ''}
                      onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      placeholder={field.placeholder}
                      required={field.key === 'name' || field.key === 'email'}
                    />
                  )}
                </label>
              ))}
              {form.allowAttachments && (
                <label>
                  Attachments (up to 5 files, 5 MB each)
                  <input
                    type="file"
                    multiple
                    onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 5))}
                  />
                </label>
              )}
              {(form.honeypotEnabled ?? true) && (
                <input
                  type="text"
                  name="_gotcha"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                  style={{ display: 'none' }}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />
              )}
              <button type="submit" className="primary-button public-form-submit" disabled={submitting}>
                {submitting ? 'Submitting…' : submitLabel}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
