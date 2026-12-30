import React, { useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import TemplateGallery from './TemplateGallery.jsx';
import { api, extractApiError } from './api.js';
import './landing.css';

export default function WorkspaceTemplates({
  user,
  setForms,
  onUseTemplate,
  onNavigate,
  onLogout,
}) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleUseTemplate(template) {
    if (creating) return;
    setError('');
    setCreating(true);
    try {
      if (onUseTemplate) {
        await onUseTemplate(template);
      } else {
        const { data: result } = await api.post('/api/forms', {
          name: template.name,
          description: template.description,
        });
        setForms((current) => [result.form, ...current]);
        onNavigate('forms');
      }
    } catch (err) {
      setError(extractApiError(err, 'Could not create form from template.').message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="workspaceTemplates" user={user} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="templates-title">
        <div className="eyebrow">WORKSPACE</div>
        <p className="intro workspace-templates-intro">
          Pick a template below to instantly create a live form in your workspace.
        </p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {creating && <p className="local-note" role="status">Creating form in PostgreSQL…</p>}
        <div className="workspace-gallery-wrap">
          <TemplateGallery onUseTemplate={handleUseTemplate} />
        </div>
      </section>
    </main>
  );
}
