import React from 'react';
import TemplateGallery from './TemplateGallery.jsx';
import './landing.css';

export default function TemplatesPage({ user, onNavigate, onAccount, onUseTemplate, templateError = '' }) {
  return (
    <div className="landing">
      <header className="landing-header">
        <button type="button" className="brand brand-home" onClick={() => onNavigate('landing')}>
          <span className="brand-mark" aria-hidden="true">C</span> Contact-Flow
        </button>
        <nav className="landing-nav" aria-label="Main navigation">
          <button type="button" className="nav-link-btn" onClick={() => onNavigate('landing')}>Home</button>
          <button type="button" className="nav-link-btn" aria-current="page" onClick={() => onNavigate('templates')}>Templates</button>
        </nav>
        {user ? (
          <button type="button" className="secondary-button" onClick={() => onNavigate('dashboard')}>Open workspace</button>
        ) : (
          <div className="header-actions">
            <button type="button" className="secondary-button" onClick={() => onAccount('login')}>Log in</button>
            <button type="button" className="primary-button" onClick={() => onAccount('register')}>Create account</button>
          </div>
        )}
      </header>

      <main className="templates-page-main">
        {templateError && (
          <div className="landing-templates">
            <p className="form-error" role="alert">{templateError}</p>
          </div>
        )}
        <TemplateGallery onUseTemplate={(template) => (onUseTemplate ? onUseTemplate(template) : onNavigate('forms'))} />
      </main>

      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="brand"><span className="brand-mark" aria-hidden="true">C</span> Contact-Flow</div>
          <nav aria-label="Footer navigation">
            <button type="button" onClick={() => onNavigate('landing')}>Home</button>
            <button type="button" onClick={() => onNavigate('templates')}>Templates</button>
            <button type="button" onClick={() => (user ? onNavigate('dashboard') : onAccount('login'))}>
              {user ? 'Workspace' : 'Log in'}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
