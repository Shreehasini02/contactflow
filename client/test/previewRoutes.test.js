import test from 'node:test';
import assert from 'node:assert/strict';
import { isProtectedPage, previewPath, previewRoute } from '../src/previewRoutes.js';

test('preview paths resolve to their screens', () => {
  for (const page of ['landing', 'templates', 'account', 'dashboard', 'forms', 'formSettings', 'workspaceTemplates', 'submissions', 'integration', 'profile']) {
    assert.equal(previewRoute(previewPath(page)).page, page);
  }
  assert.deepEqual(previewRoute('/register'), { page: 'account', mode: 'register' });
  assert.equal(previewPath('account', 'register'), '/register');
  assert.equal(previewRoute('/unknown').page, 'landing');
});

test('workspace routes require authentication while public routes do not', () => {
  for (const page of ['dashboard', 'forms', 'formSettings', 'workspaceTemplates', 'submissions', 'integration', 'profile']) {
    assert.equal(isProtectedPage(page), true);
  }
  for (const page of ['landing', 'templates', 'account', 'publicForm']) {
    assert.equal(isProtectedPage(page), false);
  }
  assert.deepEqual(previewRoute('/f/123e4567-e89b-12d3-a456-426614174000'), {
    page: 'publicForm',
    formId: '123e4567-e89b-12d3-a456-426614174000',
    mode: 'login',
  });
  assert.equal(previewPath('publicForm', 'abc-123'), '/f/abc-123');
});

