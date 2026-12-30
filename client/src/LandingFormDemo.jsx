import React, { useEffect, useState } from 'react';
import { demoEndpointPlaceholder, demoFields } from './landingDemoData.js';
import {
  findTemplateById,
  formTemplates,
  renderFieldsFetch,
  renderFieldsHtml,
  renderFieldsReact,
} from './formTemplates.js';

export default function LandingFormDemo({ activeTemplateId = 'custom', onTemplateChange }) {
  const [templateId, setTemplateId] = useState(activeTemplateId);
  const [selectedCustomKeys, setSelectedCustomKeys] = useState(['name', 'email', 'message']);
  const [selectedTemplateKeys, setSelectedTemplateKeys] = useState([]);
  const [includeHoneypot, setIncludeHoneypot] = useState(true);
  const [view, setView] = useState('preview');
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    setTemplateId(activeTemplateId);
    const tpl = findTemplateById(activeTemplateId);
    if (tpl) {
      setSelectedTemplateKeys(tpl.fields.map((field) => field.key));
    }
    setCopyStatus('');
  }, [activeTemplateId]);

  const activeTemplate = templateId === 'custom' ? null : findTemplateById(templateId);
  const availableFields = activeTemplate ? activeTemplate.fields : demoFields;
  const selectedKeys = activeTemplate ? selectedTemplateKeys : selectedCustomKeys;
  const activeFields = availableFields.filter((field) => selectedKeys.includes(field.key));

  function selectTemplate(nextId) {
    setTemplateId(nextId);
    if (onTemplateChange) onTemplateChange(nextId);
    const tpl = findTemplateById(nextId);
    if (tpl) {
      setSelectedTemplateKeys(tpl.fields.map((field) => field.key));
    }
    setCopyStatus('');
  }

  function toggleField(key) {
    const updater = (current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
    if (activeTemplate) {
      setSelectedTemplateKeys(updater);
    } else {
      setSelectedCustomKeys(updater);
    }
    setCopyStatus('');
  }

  function currentCode() {
    const options = {
      endpoint: demoEndpointPlaceholder,
      includeHoneypot,
      submitLabel: activeTemplate?.submitLabel || 'Send message',
    };
    if (view === 'fetch') return renderFieldsFetch(activeFields, options);
    if (view === 'react') return renderFieldsReact(activeFields, options);
    return renderFieldsHtml(activeFields, options);
  }

  async function copyMarkup() {
    try {
      await navigator.clipboard.writeText(currentCode());
      setCopyStatus('Code copied.');
    } catch {
      setCopyStatus('Copy unavailable. Select the code to copy it.');
    }
  }

  const tabs = [
    ['preview', 'Preview'],
    ['html', 'HTML'],
    ['fetch', 'Fetch (JS)'],
    ['react', 'React'],
  ];

  return (
    <section className="landing-demo" aria-labelledby="demo-title">
      <div className="eyebrow">INTERACTIVE BUILDER</div>
      <h2 id="demo-title">Try a form or template</h2>
      <p className="how-intro">Pick a template for shopping, payments, registrations, applications, or real estate — then copy ready-to-use HTML, JavaScript, or React code.</p>

      <div className="template-switcher" role="group" aria-label="Form templates">
        <button
          type="button"
          className="template-pill"
          aria-pressed={templateId === 'custom'}
          onClick={() => selectTemplate('custom')}
        >
          Custom contact
        </button>
        {formTemplates.map((template) => (
          <button
            key={template.id}
            type="button"
            className="template-pill"
            aria-pressed={templateId === template.id}
            onClick={() => selectTemplate(template.id)}
          >
            {template.name}
          </button>
        ))}
      </div>

      {activeTemplate?.note && (
        <p className="template-note" role="note">{activeTemplate.note}</p>
      )}

      <div className="demo-layout">
        <fieldset className="demo-options">
          <legend>{activeTemplate ? activeTemplate.name : 'Form fields'}</legend>
          {availableFields.map((field) => (
            <label key={field.key}>
              <input type="checkbox" checked={selectedKeys.includes(field.key)} onChange={() => toggleField(field.key)} />
              {field.label}
            </label>
          ))}
          <hr className="demo-divider" />
          <label className="demo-option-accent">
            <input
              type="checkbox"
              checked={includeHoneypot}
              onChange={(event) => {
                setIncludeHoneypot(event.target.checked);
                setCopyStatus('');
              }}
            />
            Spam honeypot (<code>_gotcha</code>)
          </label>
        </fieldset>
        <div className="demo-display">
          <div className="demo-tabs" aria-label="Form display">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => {
                  setView(key);
                  setCopyStatus('');
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {view === 'preview' ? (
            <div className="demo-fields">
              {activeFields.map((field) => (
                <label key={field.key}>{field.label}
                  {field.type === 'textarea'
                    ? <textarea placeholder={field.placeholder} rows={3} />
                    : <input type={field.type} placeholder={field.placeholder} />}
                </label>
              ))}
              <button type="button" className="primary-button" disabled>Send message</button>
              <p className="copy-status">
                Interactive demo only. Create a free account to generate a live PostgreSQL endpoint.
              </p>
            </div>
          ) : (
            <div>
              <pre className="code-example"><code>{currentCode()}</code></pre>
              <button type="button" className="secondary-button demo-copy" onClick={copyMarkup}>
                Copy {view === 'html' ? 'HTML' : view === 'fetch' ? 'JavaScript' : 'React'}
              </button>
              <p className="copy-status" role="status">{copyStatus}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
