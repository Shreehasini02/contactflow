import { Prisma } from '@prisma/client';

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderSubmissionHtmlPage(formName) {
  const safeName = escapeHtml(formName);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Submission received · Contact-Flow</title>
    <style>
      body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #fafafa; color: #0a0a0a; display: grid; place-items: center; min-height: 100vh; padding: 24px; }
      main { background: #ffffff; border: 1px solid #e5e5e5; border-radius: 16px; padding: 36px; max-width: 420px; width: 100%; text-align: center; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.05); }
      .mark { width: 44px; height: 44px; border-radius: 12px; background: #0a0a0a; color: #ffffff; display: grid; place-items: center; margin: 0 auto 16px; font-size: 22px; font-weight: 700; }
      h1 { margin: 0 0 8px; font-size: 24px; }
      p { margin: 0; color: #525252; line-height: 1.6; font-size: 14px; }
    </style>
  </head>
  <body>
    <main>
      <div class="mark" aria-hidden="true">✓</div>
      <h1>Message received</h1>
      <p>Thank you. Your submission for <strong>${safeName}</strong> has been saved.</p>
    </main>
  </body>
</html>`;
}

function findFieldValue(data, targetKey) {
  if (!data || typeof data !== 'object') return '';
  for (const [key, value] of Object.entries(data)) {
    if (key.toLowerCase() === targetKey) {
      return value === null || value === undefined ? '' : String(value);
    }
  }
  return '';
}

export function toPublicSubmission(row) {
  const data = row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? row.data : {};
  return {
    id: row.id,
    formId: row.formId,
    formName: row.form?.name ?? row.formName ?? '',
    name: findFieldValue(data, 'name'),
    email: findFieldValue(data, 'email'),
    message: findFieldValue(data, 'message'),
    data,
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    isSpam: Boolean(row.isSpam),
    latencyMs: row.latencyMs ?? null,
    createdAt: row.createdAt,
  };
}

export function escapeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  // Protect spreadsheet users from formula injection (CSV CWE-1236)
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildSubmissionsCsv(submissions) {
  const priorityFields = ['name', 'email', 'message'];
  const discoveredKeys = new Set();

  for (const item of submissions) {
    if (item.data && typeof item.data === 'object') {
      for (const key of Object.keys(item.data)) {
        discoveredKeys.add(key);
      }
    }
  }

  // Keep standard contact fields first without duplicating original-cased columns
  const extraKeys = [...discoveredKeys]
    .filter((key) => !priorityFields.includes(key.toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
  const fieldColumns = [
    ...priorityFields.filter((key) => [...discoveredKeys].some((found) => found.toLowerCase() === key)),
    ...extraKeys,
  ];

  const header = ['id', 'form', 'received', ...fieldColumns];
  const rows = submissions.map((item) => {
    const fieldValues = fieldColumns.map((column) => {
      if (priorityFields.includes(column)) return findFieldValue(item.data, column);
      return item.data?.[column] ?? '';
    });
    return [item.id, item.formName, item.createdAt instanceof Date ? item.createdAt.toISOString() : String(item.createdAt), ...fieldValues]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function matchesSubmissionSearch(submission, search) {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  if ((submission.formName ?? '').toLowerCase().includes(query)) return true;
  if (submission.data && typeof submission.data === 'object') {
    for (const [key, value] of Object.entries(submission.data)) {
      if (key.toLowerCase().includes(query)) return true;
      if (String(value ?? '').toLowerCase().includes(query)) return true;
    }
  }
  return false;
}

export async function queryUserSubmissions(database, {
  userId,
  formId,
  search = '',
  fromDate = null,
  toDate = null,
  limit = 100,
  offset = 0,
}) {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';

  if (trimmedSearch && typeof database.$queryRaw === 'function') {
    const pattern = `%${trimmedSearch}%`;
    const formClause = formId
      ? Prisma.sql`AND s."formId" = ${formId}::uuid`
      : Prisma.empty;
    const fromClause = fromDate
      ? Prisma.sql`AND s."createdAt" >= ${fromDate}`
      : Prisma.empty;
    const toClause = toDate
      ? Prisma.sql`AND s."createdAt" <= ${toDate}`
      : Prisma.empty;

    const rows = await database.$queryRaw(Prisma.sql`
      SELECT s."id", s."formId", s."data", s."attachments", s."isSpam", s."latencyMs", s."createdAt", f."name" AS "formName"
      FROM "Submission" s
      INNER JOIN "Form" f ON f."id" = s."formId"
      WHERE f."userId" = ${userId}::uuid
        ${formClause}
        ${fromClause}
        ${toClause}
        AND (
          CAST(s."data" AS text) ILIKE ${pattern}
          OR f."name" ILIKE ${pattern}
        )
      ORDER BY s."createdAt" DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `);

    const countRows = await database.$queryRaw(Prisma.sql`
      SELECT COUNT(*)::int AS "total"
      FROM "Submission" s
      INNER JOIN "Form" f ON f."id" = s."formId"
      WHERE f."userId" = ${userId}::uuid
        ${formClause}
        ${fromClause}
        ${toClause}
        AND (
          CAST(s."data" AS text) ILIKE ${pattern}
          OR f."name" ILIKE ${pattern}
        )
    `);

    return {
      submissions: rows.map(toPublicSubmission),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  const createdAtFilter = {};
  if (fromDate) createdAtFilter.gte = fromDate;
  if (toDate) createdAtFilter.lte = toDate;

  const where = {
    form: { userId },
    ...(formId ? { formId } : {}),
    ...(Object.keys(createdAtFilter).length > 0 ? { createdAt: createdAtFilter } : {}),
  };

  const [rows, total] = await Promise.all([
    database.submission.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...(trimmedSearch ? {} : { take: limit, skip: offset }),
      select: {
        id: true,
        formId: true,
        data: true,
        attachments: true,
        isSpam: true,
        latencyMs: true,
        createdAt: true,
        form: { select: { name: true } },
      },
    }),
    database.submission.count({ where }),
  ]);

  const mapped = rows.map(toPublicSubmission);
  if (trimmedSearch) {
    const filtered = mapped.filter((item) => matchesSubmissionSearch(item, trimmedSearch));
    return {
      submissions: filtered.slice(offset, offset + limit),
      total: filtered.length,
    };
  }

  return { submissions: mapped, total };
}
