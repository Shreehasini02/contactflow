import React, { useEffect, useState } from 'react';
import WorkspaceSidebar from './WorkspaceSidebar.jsx';
import { PreviewDialog } from './FormsPreview.jsx';
import { api, extractApiError } from './api.js';
import { formatDate } from './submissionData.js';

export default function AccountSettings({ user, onUserUpdated, onNavigate, onLogout }) {
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState('');

  const [apiKeys, setApiKeys] = useState([]);
  const [keysLoading, setKeysLoading] = useState(true);
  const [keyError, setKeyError] = useState('');
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState('production');
  const [newKeyDomains, setNewKeyDomains] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdKeyValue, setCreatedKeyValue] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [busyKeyId, setBusyKeyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.name]);

  useEffect(() => {
    let active = true;
    setKeysLoading(true);
    api.get('/api/api-keys')
      .then(({ data }) => {
        if (active) setApiKeys(data.apiKeys);
      })
      .catch((err) => {
        if (active) setKeyError(extractApiError(err, 'Could not load API keys.').message);
      })
      .finally(() => {
        if (active) setKeysLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSuccess('');

    const trimmed = name.trim();
    if (!trimmed) {
      setFieldErrors({ name: 'Name is required.' });
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.patch('/api/account/profile', { name: trimmed });
      onUserUpdated(data.user);
      setSuccess('Profile saved.');
    } catch (err) {
      const parsed = extractApiError(err, 'Could not update your profile.');
      setError(parsed.message);
      setFieldErrors(parsed.details);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateKey(event) {
    event.preventDefault();
    setKeyError('');
    setCopyStatus('');

    const trimmed = newKeyName.trim();
    if (!trimmed) {
      setKeyError('Enter a name for the API key.');
      return;
    }

    setCreatingKey(true);
    try {
      const { data } = await api.post('/api/api-keys', {
        name: trimmed,
        environment: newKeyEnv,
        allowedDomains: newKeyDomains,
      });
      setApiKeys((current) => [data.apiKey, ...current]);
      setCreatedKeyValue(data.key);
      setNewKeyName('');
      setNewKeyDomains('');
    } catch (err) {
      setKeyError(extractApiError(err, 'Could not create API key.').message);
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRotateKey(id) {
    setKeyError('');
    setCopyStatus('');
    setBusyKeyId(id);
    try {
      const { data } = await api.post(`/api/api-keys/${id}/rotate`);
      setApiKeys((current) => current.map((key) => (key.id === data.apiKey.id ? data.apiKey : key)));
      setCreatedKeyValue(data.key);
    } catch (err) {
      setKeyError(extractApiError(err, 'Could not rotate API key.').message);
    } finally {
      setBusyKeyId(null);
    }
  }

  async function copyCreatedKey() {
    try {
      await navigator.clipboard.writeText(createdKeyValue);
      setCopyStatus('Copied.');
    } catch {
      setCopyStatus('Copy unavailable. Select the key text to copy it.');
    }
  }

  async function handleRevokeKey(id) {
    setKeyError('');
    setBusyKeyId(id);
    try {
      const { data } = await api.patch(`/api/api-keys/${id}/revoke`);
      setApiKeys((current) => current.map((key) => (key.id === data.apiKey.id ? data.apiKey : key)));
    } catch (err) {
      setKeyError(extractApiError(err, 'Could not revoke API key.').message);
    } finally {
      setBusyKeyId(null);
    }
  }

  async function handleDeleteKey(id) {
    setKeyError('');
    setBusyKeyId(id);
    try {
      await api.delete(`/api/api-keys/${id}`);
      setApiKeys((current) => current.filter((key) => key.id !== id));
      setDeleteTarget(null);
    } catch (err) {
      setKeyError(extractApiError(err, 'Could not delete API key.').message);
    } finally {
      setBusyKeyId(null);
    }
  }

  return (
    <main className="workspace-layout">
      <WorkspaceSidebar page="profile" user={user} onNavigate={onNavigate} onLogout={onLogout} />
      <section className="workspace-content" aria-labelledby="account-title">
        <div className="eyebrow">ACCOUNT</div>
        <h1 id="account-title">Profile & API keys</h1>
        <p className="intro">Manage your Contact-Flow account details and API keys stored in PostgreSQL.</p>

        <section className="guide-card account-card" aria-labelledby="profile-form-title">
          <h2 id="profile-form-title">Your profile</h2>
          {error && <p className="form-error" role="alert">{error}</p>}
          {success && <p className="form-success" role="status">{success}</p>}

          <form className="dialog-form" onSubmit={handleSave} noValidate>
            <label>
              Full name
              <input
                type="text"
                name="name"
                value={name}
                maxLength={100}
                onChange={(event) => {
                  setName(event.target.value);
                  setSuccess('');
                }}
                placeholder="Your name"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name && <span className="field-error" role="alert">{fieldErrors.name}</span>}
            </label>

            <label>
              Email address
              <input type="email" value={user?.email ?? ''} readOnly disabled />
            </label>

            {user?.createdAt && (
              <p className="local-note profile-meta">Account created: {formatDate(user.createdAt)}</p>
            )}

            <div className="profile-actions">
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button type="button" className="secondary-button" onClick={onLogout}>
                Log out
              </button>
            </div>
          </form>
        </section>

        <section className="guide-card api-keys-card" aria-labelledby="api-keys-title">
          <h2 id="api-keys-title">API keys</h2>
          <p className="intro">Create keys for programmatic access. Only a hashed copy is stored in PostgreSQL.</p>

          {keyError && <p className="form-error" role="alert">{keyError}</p>}

          <form className="api-key-form" onSubmit={handleCreateKey}>
            <input
              type="text"
              value={newKeyName}
              onChange={(event) => setNewKeyName(event.target.value)}
              placeholder="e.g. Production website"
              maxLength={100}
              aria-label="API key name"
            />
            <select
              value={newKeyEnv}
              onChange={(event) => setNewKeyEnv(event.target.value)}
              aria-label="API key environment"
            >
              <option value="production">Production (cf_live_)</option>
              <option value="development">Development (cf_dev_)</option>
            </select>
            <input
              type="text"
              value={newKeyDomains}
              onChange={(event) => setNewKeyDomains(event.target.value)}
              placeholder="Optional domains (e.g. example.com, *.example.com)"
              aria-label="Allowed domains"
            />
            <button type="submit" className="primary-button" disabled={creatingKey}>
              {creatingKey ? 'Creating…' : 'Create API key'}
            </button>
          </form>

          {createdKeyValue && (
            <div className="key-reveal" role="status">
              <p className="key-reveal-warning">Copy this key now. For security, it will not be shown again.</p>
              <div className="key-reveal-row">
                <code className="key-code">{createdKeyValue}</code>
                <button type="button" className="secondary-button" onClick={copyCreatedKey}>Copy key</button>
                <button type="button" className="secondary-button" onClick={() => setCreatedKeyValue('')}>Dismiss</button>
              </div>
              {copyStatus && <p className="copy-status">{copyStatus}</p>}
            </div>
          )}

          <div className="forms-list api-keys-list">
            {keysLoading ? (
              <div className="empty-state" role="status"><p>Loading API keys…</p></div>
            ) : apiKeys.length === 0 ? (
              <div className="empty-state">
                <h3>No API keys yet</h3>
                <p>Create a key above whenever you need one.</p>
              </div>
            ) : apiKeys.map((apiKey) => {
              const isRevoked = Boolean(apiKey.revokedAt);
              return (
                <article className="form-row" key={apiKey.id}>
                  <div className="row-details">
                    <h3>
                      {apiKey.name}{' '}
                      <span className="env-pill">{apiKey.environment === 'development' ? 'Development' : 'Production'}</span>
                    </h3>
                    <p><code className="key-prefix">{apiKey.prefix}••••••••</code></p>
                    {Array.isArray(apiKey.allowedDomains) && apiKey.allowedDomains.length > 0 && (
                      <p className="row-meta">Domains: {apiKey.allowedDomains.join(', ')}</p>
                    )}
                    <p className="row-meta">
                      Created {formatDate(apiKey.createdAt)}
                      {isRevoked ? ` · Revoked ${formatDate(apiKey.revokedAt)}` : ''}
                    </p>
                  </div>
                  <span className={`form-badge ${isRevoked ? '' : 'active'}`}>{isRevoked ? 'Revoked' : 'Active'}</span>
                  <div className="row-actions">
                    <button type="button" onClick={() => handleRotateKey(apiKey.id)} disabled={busyKeyId === apiKey.id}>
                      {busyKeyId === apiKey.id ? 'Working…' : 'Rotate'}
                    </button>
                    {!isRevoked && (
                      <button type="button" onClick={() => handleRevokeKey(apiKey.id)} disabled={busyKeyId === apiKey.id}>
                        Revoke
                      </button>
                    )}
                    <button type="button" onClick={() => setDeleteTarget(apiKey)} disabled={busyKeyId === apiKey.id}>Delete</button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </section>

      {deleteTarget && (
        <PreviewDialog title="Delete API key?" onClose={() => !busyKeyId && setDeleteTarget(null)}>
          <p className="dialog-description">Permanently delete “{deleteTarget.name}”?</p>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)} disabled={Boolean(busyKeyId)}>Cancel</button>
            <button type="button" className="delete-button" onClick={() => handleDeleteKey(deleteTarget.id)} disabled={Boolean(busyKeyId)}>
              {busyKeyId ? 'Deleting…' : 'Delete key'}
            </button>
          </div>
        </PreviewDialog>
      )}
    </main>
  );
}

