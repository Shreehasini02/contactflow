import React, { lazy, Suspense, useEffect, useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import DashboardIntegrations from './DashboardIntegrations.jsx';
import { api, extractApiError } from './api.js';
import { formatDate } from './submissionData.js';

const ActivityChart = lazy(() => import('./ActivityChart.jsx'));

const emptyStats = {
  totalForms: 0,
  activeForms: 0,
  totalSubmissions: 0,
  spamBlocked: 0,
  spamRatePercent: 0,
  avgLatencyMs: null,
  topForms: [],
  dailyCounts: [],
  recentSubmissions: [],
};

export default function DashboardPreview({
  user,
  forms = [],
  wsConnected = false,
  latestSubmission = null,
  onOpenSettings,
  onNavigate,
  onLogout,
}) {
  const [stats, setStats] = useState(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const tzOffsetMinutes = new Date().getTimezoneOffset();

    api.get(`/api/dashboard/stats?tzOffsetMinutes=${encodeURIComponent(tzOffsetMinutes)}`)
      .then(({ data }) => {
        if (active) setStats({ ...emptyStats, ...data.stats });
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Could not load dashboard statistics.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!latestSubmission?.id) return;
    setStats((current) => {
      if (current.recentSubmissions.some((item) => item.id === latestSubmission.id)) {
        return current;
      }
      const nextDaily = current.dailyCounts.map((day, idx) => (
        idx === current.dailyCounts.length - 1 ? { ...day, count: day.count + 1 } : day
      ));
      const nextTopForms = current.topForms.map((item) => (
        item.id === latestSubmission.formId
          ? { ...item, submissions: item.submissions + 1 }
          : item
      ));
      return {
        ...current,
        totalSubmissions: current.totalSubmissions + 1,
        dailyCounts: nextDaily,
        topForms: nextTopForms,
        recentSubmissions: [latestSubmission, ...current.recentSubmissions].slice(0, 3),
      };
    });
  }, [latestSubmission?.id]);

  const metrics = [
    { label: 'Total forms', value: loading ? '—' : stats.totalForms },
    { label: 'Active forms', value: loading ? '—' : stats.activeForms },
    { label: 'Total submissions', value: loading ? '—' : stats.totalSubmissions },
    { label: 'Spam blocked', value: loading ? '—' : `${stats.spamBlocked} (${stats.spamRatePercent}%)` },
    { label: 'Avg latency', value: loading ? '—' : (stats.avgLatencyMs != null ? `${stats.avgLatencyMs} ms` : '—') },
  ];

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="dashboard" user={user} formsCount={forms.length} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="dashboard-title">
        <div className="eyebrow">
          WORKSPACE {wsConnected && <span className="live-dot-badge">● Live feed</span>}
        </div>
        <h1 id="dashboard-title">Dashboard</h1>
        <p className="intro">A live summary of your PostgreSQL workspace, spam protection, and real-time activity.</p>
        {error && (
          <div className="form-error" role="alert">
            {error}
            <button type="button" className="inline-retry" onClick={() => setReloadToken((n) => n + 1)}>Retry</button>
          </div>
        )}
        <div className="metric-grid">
          {metrics.map((metric) => (
            <article className="metric-card" key={metric.label}>
              <h2>{metric.label}</h2>
              <p>{metric.value}</p>
            </article>
          ))}
        </div>
        <section className="chart-card" aria-labelledby="chart-title">
          <h2 id="chart-title">Submission activity</h2>
          <p className="intro">Daily submissions over the last 7 days.</p>
          {loading ? (
            <div className="chart-area" role="status">Loading chart…</div>
          ) : (
            <Suspense fallback={<div className="chart-area" role="status">Loading chart…</div>}>
              <ActivityChart dailyCounts={stats.dailyCounts} />
            </Suspense>
          )}
          <ul className="sr-only" aria-label="Daily submission counts">
            {stats.dailyCounts.map((day) => <li key={day.key}>{day.label} — {day.count} submissions</li>)}
          </ul>
        </section>
        {stats.topForms.length > 0 && (
          <section className="recent-section" aria-labelledby="funnel-title">
            <div className="workspace-header">
              <h2 id="funnel-title">Top forms & spam ratio</h2>
              <button type="button" className="preview-link" onClick={() => onNavigate('forms')}>Manage forms →</button>
            </div>
            <div className="forms-list">
              {stats.topForms.map((item) => (
                <article className="form-row" key={item.id}>
                  <div className="row-details">
                    <h2>{item.name}</h2>
                    <p className="row-meta">
                      {item.submissions} valid · {item.spamBlocked} spam blocked
                    </p>
                  </div>
                  {onOpenSettings && (
                    <div className="row-actions">
                      <button type="button" onClick={() => onOpenSettings({ id: item.id })}>Settings</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        <section className="recent-section" aria-labelledby="recent-title">
          <div className="workspace-header">
            <h2 id="recent-title">Recent submissions</h2>
            <button type="button" className="preview-link" onClick={() => onNavigate('submissions')}>View all →</button>
          </div>
          <div className="forms-list">
            {loading ? (
              <div className="empty-state" role="status"><p>Loading recent submissions…</p></div>
            ) : stats.recentSubmissions.length ? stats.recentSubmissions.map((item) => (
              <article className="form-row" key={item.id}>
                <div className="row-details">
                  <h2>{item.name || item.email || 'Submission'}</h2>
                  <p>{item.formName}</p>
                </div>
                <time className="recent-time" dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
              </article>
            )) : <div className="empty-state"><p>No recent submissions yet.</p></div>}
          </div>
        </section>
        <DashboardIntegrations forms={forms} onNavigate={onNavigate} />
      </section>
    </main>
  );
}
