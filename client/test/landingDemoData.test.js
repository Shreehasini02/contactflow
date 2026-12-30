import test from 'node:test';
import assert from 'node:assert/strict';
import { demoFetchMarkup, demoFormMarkup, demoReactMarkup } from '../src/landingDemoData.js';

test('demo markup includes selected fields and the endpoint placeholder', () => {
  const markup = demoFormMarkup(['email', 'message']);
  assert.ok(markup.includes('YOUR_CONTACT_FLOW_ENDPOINT'));
  assert.ok(markup.includes('<input type="email" name="email">'));
  assert.ok(markup.includes('<textarea name="message">'));
  assert.ok(!markup.includes('name="company"'));
});

test('demo generators support optional honeypot, fetch JSON, and React JSX', () => {
  const html = demoFormMarkup(['name', 'phone'], { includeHoneypot: true });
  assert.ok(html.includes('name="_gotcha"'));
  assert.ok(html.includes('name="phone"'));

  const js = demoFetchMarkup(['name', 'email'], { includeHoneypot: true });
  assert.ok(js.includes('fetch("YOUR_CONTACT_FLOW_ENDPOINT"'));
  assert.ok(js.includes('_gotcha'));

  const react = demoReactMarkup(['name', 'subject'], { includeHoneypot: true });
  assert.ok(react.includes('onSubmit={handleSubmit}'));
  assert.ok(react.includes('name="subject"'));
  assert.ok(react.includes('name="_gotcha"'));
});

