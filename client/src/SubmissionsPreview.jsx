import React, { useEffect, useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import { PreviewDialog } from './FormsPreview.jsx';
import { api, extractApiError } from './api.js';
import { formatDate } from './submissionData.js';

export default function SubmissionsPreview({
  user,
  forms = [],
  wsConnected = false,
  latestSubmission = null,
  onSubmissionChanged,
  onNavigate,
  onLogout,
}) {
  const [submissions, setSubmissions] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  function buildFilterParams() {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (formFilter !== 'all') params.set('formId', formFilter);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    return params;
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = buildFilterParams();
    api.get(`/api/submissions?${params.toString()}`)
      .then(({ data }) => {
        if (!active) return;
        setSubmissions(data.submissions);
        setTotal(data.total);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Could not load submissions.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, formFilter, fromDate, toDate, reloadToken]);

  useEffect(() => {
    if (!latestSubmission?.id) return;
    if (formFilter !== 'all' && latestSubmission.formId !== formFilter) return;
    if (debouncedSearch) return;
    setSubmissions((current) => {
      if (current.some((item) => item.id === latestSubmission.id)) return current;
      return [latestSubmission, ...current];
    });
    setTotal((current) => current + 1);
  }, [latestSubmission?.id]);

  async function handleExport(format) {
    setError('');
    setExporting(format);
    try {
      const params = buildFilterParams();
      params.set('format', format);

      const response = await api.get(`/api/submissions/export?${params.toString()}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = format === 'json' ? 'contact-flow-submissions.json' : 'contact-flow-submissions.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(extractApiError(err, `Could not export submissions as ${format.toUpperCase()}.`).message);
    } finally {
      setExporting('');
    }
  }

  async function deleteSubmission(id) {
    setError('');
    setDeleting(true);
    try {
      await api.delete(`/api/submissions/${id}`);
      setSubmissions((current) => current.filter((item) => item.id !== id));
      setTotal((current) => Math.max(0, current - 1));
      setDialog(null);
      if (onSubmissionChanged) onSubmissionChanged();
    } catch (err) {
      setError(extractApiError(err, 'Could not delete the submission.').message);
    } finally {
      setDeleting(false);
    }
  }

  function submissionTitle(item) {
    return item.name || item.email || 'Submission';
  }

  function submissionSubtitle(item) {
    const parts = [];
    if (item.email && item.email !== submissionTitle(item)) parts.push(item.email);
    if (item.formName) parts.push(item.formName);
    if (Array.isArray(item.attachments) && item.attachments.length > 0) {
      parts.push(`${item.attachments.length} ${item.attachments.length === 1 ? 'file' : 'files'}`);
    }
    return parts.join(' · ');
  }

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="submissions" user={user} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="submissions-title">
        <div className="workspace-header">
          <div>
            <div className="eyebrow">
              WORKSPACE {wsConnected && <span className="live-dot-badge">● Live</span>}
            </div>
            <h1 id="submissions-title">Submissions</h1>
            <p className="intro">Review messages received through your forms.</p>
          </div>
          <div className="header-actions">
            <button type="button" className="secondary-button" disabled={!submissions.length || Boolean(exporting)} onClick={() => handleExport('json')}>
              {exporting === 'json' ? 'Exporting…' : 'Export JSON'}
            </button>
            <button type="button" className="primary-button" disabled={!submissions.length || Boolean(exporting)} onClick={() => handleExport('csv')}>
              {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        </div>
        <p className="local-note" role="status">
          Showing {submissions.length} of {total} {total === 1 ? 'submission' : 'submissions'} from PostgreSQL.
        </p>
        {error && (
          <div className="form-error" role="alert">
            {error}
            <button type="button" className="inline-retry" onClick={() => setReloadToken((n) => n + 1)}>Retry</button>
          </div>
        )}
        <div className="submission-controls submission-controls-wrap">
          <label>
            Search
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search any field or form name"
            />
          </label>
          <label>
            Form
            <select value={formFilter} onChange={(event) => setFormFilter(event.target.value)}>
              <option value="all">All forms</option>
              {forms.map((form) => (
                <option key={form.id} value={form.id}>{form.name}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          </label>
        </div>
        <div className="forms-list">
          {loading ? (
            <div className="empty-state" role="status"><p>Loading submissions…</p></div>
          ) : submissions.length ? submissions.map((item) => (
            <article className="form-row" key={item.id}>
              <div className="row-details">
                <h2>{submissionTitle(item)}</h2>
                <p>{submissionSubtitle(item)}</p>
                <p className="row-meta">
                  {formatDate(item.createdAt)}
                  {item.latencyMs != null ? ` · ${item.latencyMs} ms` : ''}
                </p>
              </div>
              <div className="row-actions">
                <button type="button" onClick={() => setDialog({ type: 'details', item })}>View</button>
                <button type="button" onClick={() => setDialog({ type: 'delete', item })}>Delete</button>
              </div>
            </article>
          )) : (
            <div className="empty-state">
              <h2>No submissions found</h2>
              <p>{search || formFilter !== 'all' || fromDate || toDate ? 'Try adjusting your search, form, or date filters.' : 'Send a request to one of your form endpoints to see it here.'}</p>
            </div>
          )}
        </div>
      </section>
      {dialog?.type === 'details' && (
        <PreviewDialog title="Submission details" onClose={() => setDialog(null)}>
          <dl className="submission-details">
            <div><dt>Form</dt><dd>{dialog.item.formName}</dd></div>
            <div><dt>Received</dt><dd>{formatDate(dialog.item.createdAt)}</dd></div>
            {Object.entries(dialog.item.data ?? {}).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{String(value ?? '')}</dd>
              </div>
            ))}
            {Array.isArray(dialog.item.attachments) && dialog.item.attachments.length > 0 && (
              <div>
                <dt>Attachments</dt>
                <dd className="attachment-list">
                  {dialog.item.attachments.map((file, index) => (
                    <a
                      key={file.key || index}
                      href={`/api/submissions/${dialog.item.id}/attachments/${index}`}
                      className="attachment-link"
                      target="_blank"
                      rel="noreferrer"
                    >
                      ↓ {file.filename} ({Math.max(1, Math.round((file.size ?? 0) / 1024))} KB)
                    </a>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setDialog(null)}>Close</button>
          </div>
        </PreviewDialog>
      )}
      {dialog?.type === 'delete' && (
        <PreviewDialog title="Delete submission?" onClose={() => !deleting && setDialog(null)}>
          <p className="dialog-description">Permanently delete this submission from PostgreSQL?</p>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setDialog(null)} disabled={deleting}>Cancel</button>
            <button type="button" className="delete-button" onClick={() => deleteSubmission(dialog.item.id)} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete submission'}
            </button>
          </div>
        </PreviewDialog>
      )}
    </main>
  );
}
