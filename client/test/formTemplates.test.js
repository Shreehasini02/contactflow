import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortTemplates,
  findTemplateById,
  findTemplateForForm,
  formTemplates,
  getCategoryCounts,
  renderFieldsFetch,
  renderFieldsHtml,
  renderFieldsReact,
} from '../src/formTemplates.js';

test('includes shopping, payment, registration, application, and real estate templates', () => {
  const ids = formTemplates.map((template) => template.id);
  for (const requiredId of ['shopping', 'payment', 'registration', 'application', 'real-estate']) {
    assert.ok(ids.includes(requiredId), `Missing template: ${requiredId}`);
    const tpl = findTemplateById(requiredId);
    assert.ok(tpl.name.length > 0);
    assert.ok(tpl.description.length > 0);
    assert.ok(tpl.fields.length >= 4);
  }
});

test('findTemplateForForm matches by mapped ID or template name', () => {
  const mapped = findTemplateForForm({ id: 'form-1', name: 'Renamed Form' }, { 'form-1': 'payment' });
  assert.equal(mapped?.id, 'payment');

  const byName = findTemplateForForm({ id: 'form-2', name: 'Order & Shopping Form' }, {});
  assert.equal(byName?.id, 'shopping');

  assert.equal(findTemplateForForm({ id: 'form-3', name: 'Custom Blank Form' }, {}), null);
});

test('category counts, filtering, and sorting work accurately', () => {
  const counts = getCategoryCounts();
  const totalCounted = counts.reduce((sum, item) => sum + item.count, 0);
  assert.equal(totalCounted, formTemplates.length);
  assert.ok(counts.every((item) => item.count >= 2));

  const shoppingOnly = filterAndSortTemplates(formTemplates, { category: 'shopping', sortBy: 'popular' });
  assert.equal(shoppingOnly.length, 2);
  assert.ok(shoppingOnly.every((item) => item.categoryId === 'shopping'));

  const sortedByName = filterAndSortTemplates(formTemplates, { category: 'all', sortBy: 'name' });
  assert.equal(sortedByName.length, formTemplates.length);
  for (let i = 1; i < sortedByName.length; i += 1) {
    assert.ok(sortedByName[i - 1].name.localeCompare(sortedByName[i].name) <= 0);
  }
});

test('template code renderers include endpoint, template fields, and optional honeypot', () => {
  const shopping = findTemplateById('shopping');
  const endpoint = 'https://example.com/api/submit/123';

  const html = renderFieldsHtml(shopping.fields, { endpoint, includeHoneypot: true });
  assert.ok(html.includes(endpoint));
  assert.ok(html.includes('name="product"'));
  assert.ok(html.includes('name="_gotcha"'));

  const js = renderFieldsFetch(shopping.fields, { endpoint, includeHoneypot: true });
  assert.ok(js.includes(endpoint));
  assert.ok(js.includes('shipping_address'));

  const react = renderFieldsReact(shopping.fields, { endpoint, includeHoneypot: true });
  assert.ok(react.includes(endpoint));
  assert.ok(react.includes('onSubmit={handleSubmit}'));
});

