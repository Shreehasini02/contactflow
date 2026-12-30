import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSubmissions, submissionsToCsv, recentSubmissions, dailySubmissionCounts } from '../src/submissionData.js';

const items = [
  { form: 'Contact', name: 'Alex', email: 'alex@example.com', message: 'Hello, "team"', received: '2026-12-23' },
  { form: 'Feedback', name: 'Jamie', email: 'jamie@example.com', message: 'Thanks', received: '2026-12-22' },
];

test('search and form filters work together', () => {
  assert.deepEqual(filterSubmissions(items, ' ALEX ', 'Contact'), [items[0]]);
  assert.deepEqual(filterSubmissions(items, 'Alex', 'Feedback'), []);
  assert.equal(filterSubmissions(items, '', 'all').length, 2);
});

test('CSV quotes commas and embedded quotation marks', () => {
  const csv = submissionsToCsv([items[0]]);
  assert.ok(csv.startsWith('form,name,email,message,received\r\n'));
  assert.ok(csv.includes('"Hello, ""team"""'));
});

test('recent submissions are ordered and limited without changing the source', () => {
  assert.deepEqual(recentSubmissions(items, 1), [items[0]]);
  assert.deepEqual(recentSubmissions([...items].reverse(), 2), items);
  assert.deepEqual(recentSubmissions([]), []);
});

test('daily counts cover seven local dates and exclude older entries', () => {
  const today = new Date(2026, 11, 24, 12);
  const received = (day) => new Date(2026, 11, day, 10).toISOString();
  const days = dailySubmissionCounts([18, 18, 24, 17, 25].map((day) => ({ received: received(day) })), today);
  assert.equal(days.length, 7);
  assert.equal(days[0].count, 2);
  assert.equal(days[6].count, 1);
  assert.equal(days.reduce((total, day) => total + day.count, 0), 3);
});
