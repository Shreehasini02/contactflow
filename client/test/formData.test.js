import test from 'node:test';
import assert from 'node:assert/strict';
import { updateFormDetails } from '../src/formData.js';

test('editing form details preserves status and other forms', () => {
  const forms = [{ id: 1, name: 'Contact', description: '', active: false }, { id: 2, name: 'Feedback', active: true }];
  const updated = updateFormDetails(forms, 1, { name: 'Website contact', description: 'Main site' });
  assert.deepEqual(updated[0], { id: 1, name: 'Website contact', description: 'Main site', active: false });
  assert.equal(updated[1], forms[1]);
  assert.equal(forms[0].name, 'Contact');
});
