import React from 'react';

export default function WorkspaceSidebar({ page, user, formsCount, onNavigate, onLogout }) {
  return (
    <aside className="workspace-sidebar">
      <button type="button" className="brand brand-home" onClick={() => onNavigate('landing')}>
        <span className="brand-mark" aria-hidden="true">C</span> Contact-Flow
      </button>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="workspace-nav" aria-label="Workspace">
        <button type="button" aria-current={page === 'dashboard' ? 'page' : undefined} onClick={() => onNavigate('dashboard')}>Dashboard</button>
        <button
          type="button"
          className="sidebar-nav-row"
          aria-current={page === 'forms' || page === 'formSettings' ? 'page' : undefined}
          onClick={() => onNavigate('forms')}
        >
          <span>Forms</span>
          {typeof formsCount === 'number' && (
            <span className="sidebar-count-badge">{formsCount}</span>
          )}
        </button>
        <button type="button" aria-current={page === 'workspaceTemplates' ? 'page' : undefined} onClick={() => onNavigate('workspaceTemplates')}>Templates</button>
        <button type="button" aria-current={page === 'submissions' ? 'page' : undefined} onClick={() => onNavigate('submissions')}>Submissions</button>
        <button type="button" aria-current={page === 'integration' ? 'page' : undefined} onClick={() => onNavigate('integration')}>Integration guide</button>
        <button type="button" aria-current={page === 'profile' ? 'page' : undefined} onClick={() => onNavigate('profile')}>Account</button>
      </nav>
      <div className="sidebar-footer">
        {user && (
          <div className="sidebar-user">
            <span className="sidebar-user-name">{user.name || 'Signed in'}</span>
            <span className="sidebar-user-email">{user.email}</span>
          </div>
        )}
        {onLogout ? (
          <button type="button" className="sidebar-back" onClick={onLogout}>Log out</button>
        ) : (
          <button type="button" className="sidebar-back" onClick={() => onNavigate('account')}>← Account</button>
        )}
      </div>
    </aside>
  );
}

