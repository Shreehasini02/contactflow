import test from 'node:test';
import assert from 'node:assert/strict';
import { readPreviewForms, writePreviewForms } from '../src/previewStorage.js';

test('preview forms round-trip through session storage', () => {
  const values = new Map();
  const storage = () => ({ getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) });
  const forms = [{ id: 1, name: 'Contact', description: 'Website', active: true }];
  assert.deepEqual(readPreviewForms(storage), []);
  assert.equal(writePreviewForms(forms, storage), true);
  assert.deepEqual(readPreviewForms(storage), forms);
});

test('unavailable or malformed storage falls back safely', () => {
  const unavailable = () => { throw new Error('Unavailable'); };
  assert.deepEqual(readPreviewForms(unavailable), []);
  assert.equal(writePreviewForms([], unavailable), false);
  assert.deepEqual(readPreviewForms(() => ({ getItem: () => '{' })), []);
});
