import React, { useEffect, useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import DashboardIntegrations from './DashboardIntegrations.jsx';
import { api, extractApiError } from './api.js';
import {
  findTemplateById,
  findTemplateForForm,
  formTemplates,
  renderFieldsFetch,
  renderFieldsHtml,
  renderFieldsReact,
} from './formTemplates.js';

const defaultContactFields = [
  { key: 'name', label: 'Name', type: 'text', placeholder: 'John' },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'john@example.com' },
  { key: 'message', label: 'Message', type: 'textarea', placeholder: 'Hello' },
];

function CodeExample({ id, title, code, children }) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus('Copied.');
    } catch {
      setCopyStatus('Copy unavailable. Select the example text to copy it.');
    }
  }

  return (
    <section className="guide-card" aria-labelledby={id}>
      <div className="workspace-header">
        <h2 id={id}>{title}</h2>
        <button type="button" className="secondary-button" onClick={copyExample}>Copy code</button>
      </div>
      {children}
      <pre className="code-example"><code>{code}</code></pre>
      <p className="copy-status" role="status">{copyStatus}</p>
    </section>
  );
}

export default function IntegrationPreview({
  user,
  forms = [],
  initialFormId = '',
  initialTemplateId = '',
  formTemplateMap = {},
  onSubmissionCreated,
  onNavigate,
  onLogout,
}) {
  const [selectedFormId, setSelectedFormId] = useState(() => initialFormId || forms[0]?.id || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => initialTemplateId || 'default');
  const [testValues, setTestValues] = useState({});
  const [submittingTest, setSubmittingTest] = useState(false);
  const [testError, setTestError] = useState('');
  const [testSuccess, setTestSuccess] = useState('');

  useEffect(() => {
    if (initialFormId && forms.some((form) => form.id === initialFormId)) {
      setSelectedFormId(initialFormId);
    } else if (!forms.some((form) => form.id === selectedFormId)) {
      setSelectedFormId(forms[0]?.id ?? '');
    }
  }, [forms, initialFormId, selectedFormId]);

  useEffect(() => {
    if (initialTemplateId) {
      setSelectedTemplateId(initialTemplateId);
    }
  }, [initialTemplateId]);

  const selectedForm = forms.find((form) => form.id === selectedFormId) ?? null;

  function handleFormChange(nextFormId) {
    setSelectedFormId(nextFormId);
    setTestError('');
    setTestSuccess('');
    const nextForm = forms.find((form) => form.id === nextFormId);
    const matched = findTemplateForForm(nextForm, formTemplateMap);
    if (matched) {
      setSelectedTemplateId(matched.id);
    }
  }

  const activeTemplate = selectedTemplateId === 'default' ? null : findTemplateById(selectedTemplateId);
  const fields = activeTemplate ? activeTemplate.fields : defaultContactFields;
  const submitLabel = activeTemplate?.submitLabel || 'Send message';

  useEffect(() => {
    const defaults = {};
    for (const field of fields) {
      defaults[field.key] = '';
    }
    setTestValues(defaults);
    setTestError('');
    setTestSuccess('');
  }, [selectedTemplateId, selectedFormId]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';
  const endpoint = selectedForm
    ? `${origin}/api/submit/${selectedForm.id}`
    : `${origin}/api/submit/YOUR_FORM_ID`;

  const example = renderFieldsFetch(fields, { endpoint, includeHoneypot: true });
  const htmlExample = renderFieldsHtml(fields, { endpoint, includeHoneypot: true, submitLabel });
  const reactExample = renderFieldsReact(fields, { endpoint, includeHoneypot: true, submitLabel });

  const apiKeyExample = `fetch("${endpoint}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": "YOUR_API_KEY"
  },
  body: JSON.stringify({
    name: "John",
    email: "john@example.com",
    message: "Hello"
  })
});`;

  async function handleTestSubmit(event) {
    event.preventDefault();
    if (!selectedForm) return;
    setTestError('');
    setTestSuccess('');

    const payload = {};
    for (const field of fields) {
      const value = (testValues[field.key] ?? '').trim();
      if (value) payload[field.key] = value;
    }

    if (Object.keys(payload).length === 0) {
      setTestError('Enter at least one field value to send a test submission.');
      return;
    }

    setSubmittingTest(true);
    try {
      await api.post(`/api/submit/${selectedForm.id}`, payload);
      setTestSuccess(`Saved submission to "${selectedForm.name}" in PostgreSQL.`);
      const cleared = {};
      for (const field of fields) cleared[field.key] = '';
      setTestValues(cleared);
      if (onSubmissionCreated) onSubmissionCreated();
    } catch (err) {
      setTestError(extractApiError(err, 'Could not submit form test.').message);
    } finally {
      setSubmittingTest(false);
    }
  }

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="integration" user={user} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="integration-title">
        <div className="eyebrow">WORKSPACE</div>
        <h1 id="integration-title">Integration guide</h1>
        <p className="intro">Connect any website or HTML form directly to your live Contact-Flow endpoint.</p>

        <div className="submission-controls guide-selectors">
          {forms.length > 0 ? (
            <label>
              Target form
              <select value={selectedFormId} onChange={(event) => handleFormChange(event.target.value)}>
                {forms.map((form) => (
                  <option key={form.id} value={form.id}>
                    {form.name} {form.active ? '(Active)' : '(Inactive)'}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="local-note">
              No forms yet. <button type="button" className="inline-retry" onClick={() => onNavigate('forms')}>Create a form</button> to generate a live endpoint URL.
            </p>
          )}
          <label>
            Field template
            <select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
              <option value="default">Standard contact</option>
              {formTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.category} — {template.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {activeTemplate?.note && (
          <p className="template-note" role="note">{activeTemplate.note}</p>
        )}

        {selectedForm && !selectedForm.active && (
          <p className="form-error" role="status">
            This form is currently inactive and will reject submissions (403) until you activate it.
          </p>
        )}

        {selectedForm && (
          <section className="guide-card live-tester-card" aria-labelledby="live-tester-title">
            <div className="workspace-header">
              <div>
                <h2 id="live-tester-title">Test live form</h2>
                <p className="intro">Send a real test submission directly to <code>{selectedForm.name}</code>.</p>
              </div>
              <button type="button" className="preview-link" onClick={() => onNavigate('submissions')}>
                View submissions →
              </button>
            </div>
            {testError && <p className="form-error" role="alert">{testError}</p>}
            {testSuccess && <p className="form-success" role="status">{testSuccess}</p>}
            <form className="dialog-form live-tester-form" onSubmit={handleTestSubmit}>
              <div className="live-tester-grid">
                {fields.map((field) => (
                  <label key={field.key} className={field.type === 'textarea' ? 'live-tester-full' : ''}>
                    {field.label}
                    {field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        value={testValues[field.key] ?? ''}
                        onChange={(event) => setTestValues((current) => ({ ...current, [field.key]: event.target.value }))}
                        placeholder={field.placeholder}
                      />
                    ) : (
                      <input
                        type={field.type}
                        value={testValues[field.key] ?? ''}
                        onChange={(event) => setTestValues((current) => ({ ...current, [field.key]: event.target.value }))}
                        placeholder={field.placeholder}
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="profile-actions">
                <button type="submit" className="primary-button" disabled={submittingTest || !selectedForm.active}>
                  {submittingTest ? 'Submitting…' : submitLabel}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    const sample = {};
                    for (const field of fields) sample[field.key] = field.placeholder;
                    setTestValues(sample);
                    setTestError('');
                  }}
                >
                  Fill sample values
                </button>
              </div>
            </form>
          </section>
        )}

        <DashboardIntegrations
          forms={forms}
          onNavigate={onNavigate}
          columns={4}
          endpointOverride={endpoint}
          showGuideLink={false}
        />

        <div className="guide-code-stack">
          <CodeExample id="html-example-title" title="HTML form example" code={htmlExample}>
            <p className="intro">Works directly with standard browser forms — includes the <code>_gotcha</code> spam trap.</p>
          </CodeExample>
          <CodeExample id="example-title" title="JavaScript fetch example (JSON)" code={example} />
          <CodeExample id="react-example-title" title="React example" code={reactExample} />
          <CodeExample id="apikey-example-title" title="Optional API key header" code={apiKeyExample}>
            <p className="intro">If you send an <code>X-API-Key</code> header, Contact-Flow verifies that the key is active and belongs to the form owner.</p>
          </CodeExample>
        </div>
      </section>
    </main>
  );
}
