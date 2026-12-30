function localDayKey(date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function dailySubmissionCounts(submissions, today = new Date()) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
    return { key: localDayKey(date), label: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date), count: 0 };
  });
  const byDay = new Map(days.map((day) => [day.key, day]));
  for (const item of submissions) {
    const day = byDay.get(localDayKey(new Date(item.received)));
    if (day) day.count += 1;
  }
  return days;
}

export function recentSubmissions(submissions, limit = 3) {
  return [...submissions].sort((a, b) => new Date(b.received) - new Date(a.received)).slice(0, limit);
}

export function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function filterSubmissions(submissions, search, form) {
  const query = search.trim().toLowerCase();
  return submissions.filter((item) =>
    (form === 'all' || item.form === form) &&
    [item.form, item.name, item.email, item.message].some((value) => value.toLowerCase().includes(query))
  );
}

export function submissionsToCsv(items) {
  const columns = ['form', 'name', 'email', 'message', 'received'];
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
  return [columns.join(','), ...items.map((item) => columns.map((column) => quote(item[column])).join(','))].join('\r\n');
}
