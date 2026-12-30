import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FormsPreview from './FormsPreview.jsx';
import SubmissionsPreview from './SubmissionsPreview.jsx';
import DashboardPreview from './DashboardPreview.jsx';
import LandingHero from './LandingHero.jsx';
import IntegrationPreview from './IntegrationPreview.jsx';
import AccountPreview from './AccountPreview.jsx';
import AccountSettings from './AccountSettings.jsx';
import TemplatesPage from './TemplatesPage.jsx';
import WorkspaceTemplates from './WorkspaceTemplates.jsx';
import PublicFormPage from './PublicFormPage.jsx';
import FormSettingsView from './FormSettingsView.jsx';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import { api, extractApiError } from './api.js';
import { findTemplateById, findTemplateForForm } from './formTemplates.js';
import { isProtectedPage, previewPath, previewRoute } from './previewRoutes.js';
import './styles.css';

const PENDING_TEMPLATE_KEY = 'contact-flow-pending-template';
const FORM_TEMPLATES_MAP_KEY = 'contact-flow-form-templates';

function readPendingTemplate() {
  try {
    const id = globalThis.sessionStorage?.getItem(PENDING_TEMPLATE_KEY);
    return id ? findTemplateById(id) : null;
  } catch {
    return null;
  }
}

function writePendingTemplate(template) {
  try {
    if (template) {
      globalThis.sessionStorage?.setItem(PENDING_TEMPLATE_KEY, template.id);
    } else {
      globalThis.sessionStorage?.removeItem(PENDING_TEMPLATE_KEY);
    }
  } catch {
    // Ignore unavailable storage
  }
}

function readFormTemplateMap() {
  try {
    const raw = globalThis.sessionStorage?.getItem(FORM_TEMPLATES_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeFormTemplateMap(nextMap) {
  try {
    globalThis.sessionStorage?.setItem(FORM_TEMPLATES_MAP_KEY, JSON.stringify(nextMap));
  } catch {
    // Ignore unavailable storage
  }
}

function App() {
  const [route, setRoute] = useState(() => previewRoute(window.location.pathname));
  const { page, mode } = route;
  const [forms, setForms] = useState([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsError, setFormsError] = useState('');
  const [status, setStatus] = useState('Checking API…');
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [pendingTemplate, setPendingTemplate] = useState(readPendingTemplate);
  const [templateError, setTemplateError] = useState('');
  const [createdBanner, setCreatedBanner] = useState(null);
  const [formTemplateMap, setFormTemplateMap] = useState(readFormTemplateMap);
  const [integrationTarget, setIntegrationTarget] = useState({ formId: '', templateId: 'default' });
  const [settingsFormId, setSettingsFormId] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [latestSubmission, setLatestSubmission] = useState(null);

  function updatePendingTemplate(template) {
    setPendingTemplate(template);
    writePendingTemplate(template);
  }

  function recordFormTemplate(form, template) {
    if (!form?.id || !template?.id) return;
    setFormTemplateMap((current) => {
      const next = { ...current, [form.id]: template.id };
      writeFormTemplateMap(next);
      return next;
    });
  }

  async function loadForms() {
    setFormsLoading(true);
    setFormsError('');
    try {
      const { data } = await api.get('/api/forms');
      setForms(data.forms);
    } catch (err) {
      setFormsError(extractApiError(err, 'Could not load your forms.').message);
    } finally {
      setFormsLoading(false);
    }
  }

  function navigate(nextPage, nextMode = 'login', { replace = false } = {}) {
    const path = previewPath(nextPage, nextMode);
    if (window.location.pathname !== path || window.location.hash) {
      if (replace) {
        window.history.replaceState(null, '', path);
      } else {
        window.history.pushState(null, '', path);
      }
    }
    setRoute(previewRoute(path));
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    const handlePopState = () => setRoute(previewRoute(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    api.get('/api/status')
      .then(({ data }) => setStatus(`API ${data.status}`))
      .catch(() => setStatus('API unavailable'));
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/api/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadForms();
    } else {
      setForms([]);
      setFormsError('');
      setLatestSubmission(null);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      setWsConnected(false);
      return undefined;
    }

    let closed = false;
    let socket = null;
    let reconnectTimer = null;

    function connect() {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${protocol}//${window.location.host}/ws`);

      socket.onopen = () => {
        if (!closed) setWsConnected(true);
      };
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload?.type === 'submission.created' && payload.submission) {
            setLatestSubmission(payload.submission);
          }
        } catch {
          // Ignore malformed frame
        }
      };
      socket.onclose = () => {
        if (closed) return;
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 4000);
      };
      socket.onerror = () => {
        socket?.close();
      };
    }

    connect();
    return () => {
      closed = true;
      setWsConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!authChecked) return;
    if (!user && isProtectedPage(page)) {
      setAuthNotice('Please log in to access your workspace.');
      navigate('account', 'login', { replace: true });
    } else if (user && page === 'account') {
      setAuthNotice('');
      navigate('dashboard', 'login', { replace: true });
    }
  }, [authChecked, user, page]);

  async function createFormFromTemplate(template) {
    setTemplateError('');
    const { data: result } = await api.post('/api/forms', {
      name: template.name,
      description: template.description,
    });
    setForms((current) => {
      const filtered = current.filter((item) => item.id !== result.form.id);
      return [result.form, ...filtered];
    });
    recordFormTemplate(result.form, template);
    setCreatedBanner({ form: result.form, templateId: template.id });
    setIntegrationTarget({ formId: result.form.id, templateId: template.id });
    return result.form;
  }

  async function handleUseTemplate(template) {
    setTemplateError('');
    if (!user) {
      updatePendingTemplate(template);
      setAuthNotice(`Log in or create an account to use the "${template.name}" template.`);
      navigate('account', 'login');
      return;
    }

    try {
      await createFormFromTemplate(template);
      navigate('forms');
    } catch (err) {
      setTemplateError(extractApiError(err, 'Could not create form from template.').message);
    }
  }

  function handleOpenIntegration(form, explicitTemplateId = '') {
    const matched = explicitTemplateId
      ? findTemplateById(explicitTemplateId)
      : findTemplateForForm(form, formTemplateMap);
    setIntegrationTarget({
      formId: form.id,
      templateId: matched?.id ?? 'default',
    });
    navigate('integration');
  }

  async function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser);
    setAuthNotice('');
    if (pendingTemplate) {
      const templateToCreate = pendingTemplate;
      updatePendingTemplate(null);
      navigate('forms', 'login', { replace: true });
      try {
        await createFormFromTemplate(templateToCreate);
      } catch (err) {
        setFormsError(extractApiError(err, 'Logged in, but could not create the selected template form.').message);
      }
      return;
    }
    navigate('dashboard', 'login', { replace: true });
  }

  async function handleLogout() {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Clear local session state even if network request fails
    }
    setUser(null);
    setForms([]);
    setCreatedBanner(null);
    updatePendingTemplate(null);
    setAuthNotice('You have been logged out.');
    navigate('account', 'login', { replace: true });
  }

  if (page === 'landing') {
    return (
      <LandingHero
        user={user}
        onNavigate={navigate}
        onAccount={(nextMode) => navigate('account', nextMode)}
        onUseTemplate={handleUseTemplate}
      />
    );
  }
  if (page === 'templates') {
    return (
      <TemplatesPage
        user={user}
        onNavigate={navigate}
        onAccount={(nextMode) => navigate('account', nextMode)}
        onUseTemplate={handleUseTemplate}
        templateError={templateError}
      />
    );
  }
  if (page === 'publicForm') {
    return (
      <PublicFormPage
        formId={route.formId}
        formTemplateMap={formTemplateMap}
        onNavigate={navigate}
      />
    );
  }

  if (isProtectedPage(page) && !authChecked) {
    return (
      <main className="session-loading" role="status">
        <div className="brand"><span className="brand-mark" aria-hidden="true">C</span> Contact-Flow</div>
        <p>Checking your session…</p>
      </main>
    );
  }

  if (isProtectedPage(page) && !user) {
    return (
      <AccountPreview
        mode="login"
        onNavigate={navigate}
        status={status}
        authNotice={authNotice || 'Please log in to access your workspace.'}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  function openFormSettings(form) {
    if (form?.id) setSettingsFormId(form.id);
    navigate('formSettings');
  }

  if (page === 'dashboard') {
    return (
      <DashboardPreview
        user={user}
        forms={forms}
        wsConnected={wsConnected}
        latestSubmission={latestSubmission}
        onOpenSettings={openFormSettings}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    );
  }
  if (page === 'forms') {
    return (
      <FormsPreview
        user={user}
        forms={forms}
        setForms={setForms}
        formsLoading={formsLoading}
        formsError={formsError}
        onReloadForms={loadForms}
        createdBanner={createdBanner}
        onDismissBanner={() => setCreatedBanner(null)}
        onTemplateCreated={(form, template) => {
          recordFormTemplate(form, template);
          setCreatedBanner({ form, templateId: template.id });
          setIntegrationTarget({ formId: form.id, templateId: template.id });
        }}
        onOpenIntegration={handleOpenIntegration}
        onOpenSettings={openFormSettings}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    );
  }
  if (page === 'formSettings') {
    return (
      <main className="workspace-layout">
        <WorkspaceSidebar
          page="formSettings"
          user={user}
          formsCount={forms.length}
          onNavigate={navigate}
          onLogout={handleLogout}
        />
        <section className="workspace-content" aria-label="Form settings">
          <FormSettingsView
            forms={forms}
            selectedFormId={settingsFormId}
            onSelectForm={(id) => setSettingsFormId(id)}
            onFormUpdated={(updatedForm) => {
              setForms((prev) => prev.map((f) => (f.id === updatedForm.id ? { ...f, ...updatedForm } : f)));
            }}
            onNavigate={navigate}
            user={user}
          />
        </section>
      </main>
    );
  }
  if (page === 'workspaceTemplates') {
    return (
      <WorkspaceTemplates
        user={user}
        setForms={setForms}
        onUseTemplate={handleUseTemplate}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    );
  }
  if (page === 'submissions') {
    return (
      <SubmissionsPreview
        user={user}
        forms={forms}
        wsConnected={wsConnected}
        latestSubmission={latestSubmission}
        onSubmissionChanged={loadForms}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    );
  }
  if (page === 'integration') {
    return (
      <IntegrationPreview
        user={user}
        forms={forms}
        initialFormId={integrationTarget.formId}
        initialTemplateId={integrationTarget.templateId}
        formTemplateMap={formTemplateMap}
        onSubmissionCreated={loadForms}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    );
  }
  if (page === 'profile') {
    return <AccountSettings user={user} onUserUpdated={setUser} onNavigate={navigate} onLogout={handleLogout} />;
  }

  return (
    <AccountPreview
      mode={mode}
      onNavigate={navigate}
      status={status}
      authNotice={authNotice}
      onAuthenticated={handleAuthenticated}
    />
  );
}

createRoot(document.getElementById('root')).render(<App />);
