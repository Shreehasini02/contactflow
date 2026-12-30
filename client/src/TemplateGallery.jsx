import React, { useMemo, useState } from 'react';
import { PreviewDialog } from './FormsPreview.jsx';
import {
  filterAndSortTemplates,
  formTemplates,
  getCategoryCounts,
  renderFieldsFetch,
  renderFieldsHtml,
  renderFieldsReact,
  templateCategories,
} from './formTemplates.js';
import { demoEndpointPlaceholder } from './landingDemoData.js';

function MiniFormCard({ template }) {
  const previewFields = template.fields.slice(0, 4);
  const twoCol = previewFields.length >= 2 && previewFields[0].type !== 'textarea' && previewFields[1].type !== 'textarea';

  return (
    <div className="mini-form-card" aria-hidden="true">
      <div className="mini-form-title">{template.name}</div>
      {twoCol ? (
        <div className="mini-form-pair">
          {previewFields.slice(0, 2).map((field) => (
            <div className="mini-field" key={field.key}>
              <span>{field.label}</span>
              <div className="mini-input">{field.placeholder}</div>
            </div>
          ))}
        </div>
      ) : null}
      {(twoCol ? previewFields.slice(2) : previewFields).map((field) => (
        <div className="mini-field" key={field.key}>
          <span>{field.label}</span>
          <div className={`mini-input ${field.type === 'textarea' ? 'mini-textarea' : ''}`}>
            {field.placeholder}
          </div>
        </div>
      ))}
      <div className="mini-submit">{template.submitLabel || 'Send message'}</div>
    </div>
  );
}

export default function TemplateGallery({ onPreviewInBuilder, onUseTemplate }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('popular');
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [modalTab, setModalTab] = useState('preview');
  const [copyStatus, setCopyStatus] = useState('');
  const [busyTemplateId, setBusyTemplateId] = useState(null);

  const categoryCounts = useMemo(() => getCategoryCounts(formTemplates), []);
  const filteredTemplates = useMemo(
    () => filterAndSortTemplates(formTemplates, { category: selectedCategory, sortBy }),
    [selectedCategory, sortBy],
  );

  const activeCategoryLabel = selectedCategory === 'all'
    ? 'All form templates'
    : (templateCategories.find((cat) => cat.id === selectedCategory)?.label ?? 'Form templates');

  function openPreviewModal(template) {
    setPreviewTemplate(template);
    setModalTab('preview');
    setCopyStatus('');
  }

  async function triggerUseTemplate(template) {
    if (!onUseTemplate || busyTemplateId) return;
    setBusyTemplateId(template.id);
    try {
      await onUseTemplate(template);
    } finally {
      setBusyTemplateId(null);
    }
  }

  function currentModalCode(template) {
    const options = {
      endpoint: demoEndpointPlaceholder,
      includeHoneypot: true,
      submitLabel: template.submitLabel || 'Send message',
    };
    if (modalTab === 'fetch') return renderFieldsFetch(template.fields, options);
    if (modalTab === 'react') return renderFieldsReact(template.fields, options);
    return renderFieldsHtml(template.fields, options);
  }

  async function copyModalCode() {
    if (!previewTemplate) return;
    try {
      await navigator.clipboard.writeText(currentModalCode(previewTemplate));
      setCopyStatus('Code copied.');
    } catch {
      setCopyStatus('Copy unavailable. Select the text to copy it.');
    }
  }

  return (
    <section className="landing-templates" aria-labelledby="templates-title">
      <div className="gallery-layout">
        <aside className="gallery-sidebar" aria-label="Template filters">
          <div className="gallery-sort-row">
            <label htmlFor="template-sort" className="gallery-sidebar-heading">SORT BY</label>
            <select
              id="template-sort"
              className="gallery-sort-select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="popular">Popular</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>

          <div className="gallery-sidebar-section">
            <div className="gallery-sidebar-heading">CATEGORIES</div>
            <button
              type="button"
              className="gallery-cat-btn gallery-cat-all"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
            >
              <span>All templates</span>
              <span className="gallery-cat-count">{formTemplates.length}</span>
            </button>

            <div className="gallery-sub-heading">FORM TYPES</div>
            <div className="gallery-cat-list">
              {categoryCounts.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="gallery-cat-btn"
                  aria-pressed={selectedCategory === category.id}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  <span>{category.label}</span>
                  <span className="gallery-cat-count">{category.count}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="gallery-main">
          <div className="gallery-header">
            <h2 id="templates-title">{activeCategoryLabel}</h2>
            <span className="gallery-total">
              {filteredTemplates.length} {filteredTemplates.length === 1 ? 'template' : 'templates'}
            </span>
          </div>

          <div className="gallery-grid">
            {filteredTemplates.map((template) => {
              const isBusy = busyTemplateId === template.id;
              return (
                <article className="gallery-card" key={template.id}>
                  <button
                    type="button"
                    className={`gallery-preview preview-surface-${template.previewStyle}`}
                    onClick={() => openPreviewModal(template)}
                    aria-label={`Preview ${template.name}`}
                  >
                    <MiniFormCard template={template} />
                    <span className="preview-hover-pill">Preview template</span>
                  </button>

                  <div className="gallery-card-body">
                    <h3>{template.name}</h3>
                    <p className="gallery-desc">{template.description}</p>
                    <span className="gallery-tag">{template.category}</span>
                  </div>

                  <button
                    type="button"
                    className="gallery-use-btn"
                    disabled={Boolean(busyTemplateId)}
                    onClick={() => triggerUseTemplate(template)}
                  >
                    {isBusy ? 'Creating form…' : 'Use Template'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {previewTemplate && (
        <PreviewDialog title={previewTemplate.name} onClose={() => setPreviewTemplate(null)}>
          <p className="dialog-description">{previewTemplate.description}</p>
          {previewTemplate.note && (
            <p className="template-note" role="note">{previewTemplate.note}</p>
          )}
          <div className="demo-tabs" aria-label="Template preview tabs">
            {[
              ['preview', 'Preview'],
              ['html', 'HTML'],
              ['fetch', 'Fetch (JS)'],
              ['react', 'React'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={modalTab === key}
                onClick={() => {
                  setModalTab(key);
                  setCopyStatus('');
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {modalTab === 'preview' ? (
            <div className="demo-fields modal-preview-fields">
              {previewTemplate.fields.map((field) => (
                <label key={field.key}>
                  {field.label}
                  {field.type === 'textarea' ? (
                    <textarea placeholder={field.placeholder} rows={2} readOnly />
                  ) : (
                    <input type={field.type} placeholder={field.placeholder} readOnly />
                  )}
                </label>
              ))}
              <button type="button" className="primary-button" disabled>
                {previewTemplate.submitLabel || 'Send message'}
              </button>
            </div>
          ) : (
            <div>
              <pre className="code-example modal-code-example"><code>{currentModalCode(previewTemplate)}</code></pre>
              <button type="button" className="secondary-button demo-copy" onClick={copyModalCode}>
                Copy code
              </button>
              {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
            </div>
          )}

          <div className="dialog-actions">
            {onPreviewInBuilder && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  const id = previewTemplate.id;
                  setPreviewTemplate(null);
                  onPreviewInBuilder(id);
                }}
              >
                Customize in builder
              </button>
            )}
            <button
              type="button"
              className="primary-button"
              disabled={Boolean(busyTemplateId)}
              onClick={async () => {
                const tpl = previewTemplate;
                setPreviewTemplate(null);
                await triggerUseTemplate(tpl);
              }}
            >
              {busyTemplateId === previewTemplate.id ? 'Creating form…' : 'Use Template'}
            </button>
          </div>
        </PreviewDialog>
      )}
    </section>
  );
}
