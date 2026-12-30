export const templateCategories = [
  { id: 'shopping', label: 'Shopping & orders' },
  { id: 'payment', label: 'Payment forms' },
  { id: 'registration', label: 'Event registration' },
  { id: 'application', label: 'Job application & HR' },
  { id: 'real-estate', label: 'Real estate' },
  { id: 'contact', label: 'Contact & lead capture' },
];

export const formTemplates = [
  {
    id: 'shopping',
    categoryId: 'shopping',
    category: 'Shopping & orders',
    name: 'Order & Shopping Form',
    description: 'Collect product selections, quantities, shipping address, and delivery notes with instant PostgreSQL storage.',
    previewStyle: 'light',
    popularRank: 1,
    submitLabel: 'Place order',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Jordan Patel' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'jordan@example.com' },
      { key: 'product', label: 'Product / SKU', type: 'text', placeholder: 'Classic Canvas Tote' },
      { key: 'quantity', label: 'Quantity', type: 'number', placeholder: '1' },
      { key: 'shipping_address', label: 'Shipping address', type: 'textarea', placeholder: 'Street, city, postal code' },
      { key: 'notes', label: 'Order notes', type: 'textarea', placeholder: 'Gift note or delivery preference' },
    ],
  },
  {
    id: 'payment',
    categoryId: 'payment',
    category: 'Payment forms',
    name: 'Payment Confirmation Form',
    description: 'Collect invoice numbers, payment references, amount paid, and billing email for instant reconciliation.',
    note: 'Safe billing workflow: collect invoice/reference numbers here rather than raw card numbers or CVVs.',
    previewStyle: 'dark',
    popularRank: 2,
    submitLabel: 'Confirm payment',
    fields: [
      { key: 'name', label: 'Payer name', type: 'text', placeholder: 'Samira Khan' },
      { key: 'email', label: 'Billing email', type: 'email', placeholder: 'billing@example.com' },
      { key: 'invoice_number', label: 'Invoice number', type: 'text', placeholder: 'INV-2026-0412' },
      { key: 'amount', label: 'Amount paid', type: 'text', placeholder: '249.00' },
      { key: 'payment_method', label: 'Payment method', type: 'text', placeholder: 'Bank transfer / UPI / Stripe link' },
      { key: 'reference_id', label: 'Transaction reference', type: 'text', placeholder: 'TXN-98451230' },
    ],
  },
  {
    id: 'registration',
    categoryId: 'registration',
    category: 'Event registration',
    name: 'Event & Workshop Registration',
    description: 'Register attendees for events, webinars, courses, or community programs with session preferences.',
    previewStyle: 'grid',
    popularRank: 3,
    submitLabel: 'Register now',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Taylor Kim' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'taylor@example.com' },
      { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 (555) 234-5678' },
      { key: 'organization', label: 'Organization / School', type: 'text', placeholder: 'Acme Studio' },
      { key: 'session', label: 'Preferred session', type: 'text', placeholder: 'Morning workshop (10:00 AM)' },
      { key: 'requirements', label: 'Questions or requirements', type: 'textarea', placeholder: 'Accessibility or dietary notes' },
    ],
  },
  {
    id: 'application',
    categoryId: 'application',
    category: 'Job application & HR',
    name: 'Job & Program Application',
    description: 'Review candidate contact details, target role, portfolio links, and cover notes in one organized inbox.',
    previewStyle: 'light',
    popularRank: 4,
    submitLabel: 'Submit application',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Alex Morgan' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'alex@example.com' },
      { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 (555) 987-6543' },
      { key: 'position', label: 'Position / Program', type: 'text', placeholder: 'Frontend Engineer' },
      { key: 'portfolio_url', label: 'Portfolio / LinkedIn URL', type: 'url', placeholder: 'https://example.com/portfolio' },
      { key: 'cover_note', label: 'Why are you applying?', type: 'textarea', placeholder: 'Share a short summary of your experience' },
    ],
  },
  {
    id: 'real-estate',
    categoryId: 'real-estate',
    category: 'Real estate',
    name: 'Property Inquiry & Viewing',
    description: 'Capture buyer or renter leads, property references, budget ranges, and preferred tour dates.',
    previewStyle: 'dark',
    popularRank: 5,
    submitLabel: 'Schedule viewing',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Maya Lin' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'maya@example.com' },
      { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 (555) 456-7890' },
      { key: 'property_id', label: 'Property address / ID', type: 'text', placeholder: '42 Oak Street, Apt 4B' },
      { key: 'budget', label: 'Budget range', type: 'text', placeholder: '$450,000 - $550,000' },
      { key: 'preferred_date', label: 'Preferred viewing date', type: 'date', placeholder: '2026-12-30' },
      { key: 'message', label: 'Questions for agent', type: 'textarea', placeholder: 'Interested in scheduling a tour' },
    ],
  },
  {
    id: 'contact-html',
    categoryId: 'contact',
    category: 'Contact & lead capture',
    name: 'Free HTML Contact Form',
    description: 'Clean HTML contact form with name, email, phone, and message plus built-in _gotcha spam protection.',
    previewStyle: 'grid',
    popularRank: 6,
    submitLabel: 'Send message',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Jane Builder' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'jane@example.com' },
      { key: 'phone', label: 'Phone', type: 'tel', placeholder: '+1 415 555 0142' },
      { key: 'message', label: 'Message', type: 'textarea', placeholder: 'How can we help?' },
    ],
  },
  {
    id: 'shopping-quote',
    categoryId: 'shopping',
    category: 'Shopping & orders',
    name: 'Wholesale & Bulk Quote',
    description: 'Let B2B buyers request custom volume pricing, SKU lists, and target delivery timelines.',
    previewStyle: 'grid',
    popularRank: 7,
    submitLabel: 'Request quote',
    fields: [
      { key: 'name', label: 'Contact name', type: 'text', placeholder: 'Elena Brooks' },
      { key: 'email', label: 'Work email', type: 'email', placeholder: 'elena@company.com' },
      { key: 'company', label: 'Company name', type: 'text', placeholder: 'Northwind Goods' },
      { key: 'units', label: 'Estimated units', type: 'number', placeholder: '250' },
      { key: 'details', label: 'Items & timeline', type: 'textarea', placeholder: 'SKU list and delivery target' },
    ],
  },
  {
    id: 'payment-invoice',
    categoryId: 'payment',
    category: 'Payment forms',
    name: 'Billing & Invoice Request',
    description: 'Collect company tax details, billing contact, purchase order numbers, and invoice preferences.',
    note: 'Safe billing workflow: collect billing details and PO numbers here rather than card numbers.',
    previewStyle: 'light',
    popularRank: 8,
    submitLabel: 'Request invoice',
    fields: [
      { key: 'name', label: 'Billing contact', type: 'text', placeholder: 'David Chen' },
      { key: 'email', label: 'Accounts email', type: 'email', placeholder: 'ap@company.com' },
      { key: 'company', label: 'Legal company name', type: 'text', placeholder: 'Acme Corp LLC' },
      { key: 'po_number', label: 'PO / Reference', type: 'text', placeholder: 'PO-2026-881' },
      { key: 'address', label: 'Billing address', type: 'textarea', placeholder: 'Registered billing address' },
    ],
  },
  {
    id: 'registration-waitlist',
    categoryId: 'registration',
    category: 'Event registration',
    name: 'Product Launch Waitlist',
    description: 'Capture early-access signups, team size, and role so you can onboard users cleanly.',
    previewStyle: 'dark',
    popularRank: 9,
    submitLabel: 'Join waitlist',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Priya Nair' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'priya@example.com' },
      { key: 'role', label: 'Role / Team', type: 'text', placeholder: 'Product Design' },
      { key: 'use_case', label: 'What are you building?', type: 'textarea', placeholder: 'Tell us about your project' },
    ],
  },
  {
    id: 'application-internship',
    categoryId: 'application',
    category: 'Job application & HR',
    name: 'Internship & Fellowship Form',
    description: 'Accept student or fellow applications with university info, availability dates, and project links.',
    previewStyle: 'grid',
    popularRank: 10,
    submitLabel: 'Apply now',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Marcus Reed' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'marcus@university.edu' },
      { key: 'school', label: 'University / Program', type: 'text', placeholder: 'State University' },
      { key: 'portfolio_url', label: 'GitHub / Portfolio', type: 'url', placeholder: 'https://github.com/username' },
      { key: 'statement', label: 'Short introduction', type: 'textarea', placeholder: 'What excites you about this role?' },
    ],
  },
  {
    id: 'real-estate-rental',
    categoryId: 'real-estate',
    category: 'Real estate',
    name: 'Rental & Lease Inquiry',
    description: 'Screen prospective tenants with move-in date, unit preference, occupants, and contact info.',
    previewStyle: 'light',
    popularRank: 11,
    submitLabel: 'Submit inquiry',
    fields: [
      { key: 'name', label: 'Applicant name', type: 'text', placeholder: 'Nadia Alvarez' },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'nadia@example.com' },
      { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 (555) 312-9080' },
      { key: 'move_in_date', label: 'Desired move-in date', type: 'date', placeholder: '2027-01-15' },
      { key: 'unit_type', label: 'Unit / Bedrooms', type: 'text', placeholder: '2 Bedroom · Pet friendly' },
    ],
  },
  {
    id: 'contact-support',
    categoryId: 'contact',
    category: 'Contact & lead capture',
    name: 'Customer Support Request',
    description: 'Route customer questions with topic, account email, and issue summary directly into your inbox.',
    previewStyle: 'dark',
    popularRank: 12,
    submitLabel: 'Submit ticket',
    fields: [
      { key: 'name', label: 'Full name', type: 'text', placeholder: 'Chris Parker' },
      { key: 'email', label: 'Account email', type: 'email', placeholder: 'chris@example.com' },
      { key: 'topic', label: 'Topic', type: 'text', placeholder: 'Billing / Account / Bug' },
      { key: 'message', label: 'Describe your issue', type: 'textarea', placeholder: 'Include steps or order details' },
    ],
  },
];

export function findTemplateById(id) {
  return formTemplates.find((template) => template.id === id) ?? null;
}

export function findTemplateForForm(form, formTemplateMap = {}) {
  if (!form) return null;
  const mappedId = formTemplateMap?.[form.id];
  if (mappedId) {
    const mapped = findTemplateById(mappedId);
    if (mapped) return mapped;
  }
  const normalizedName = typeof form.name === 'string' ? form.name.trim().toLowerCase() : '';
  if (!normalizedName) return null;
  return formTemplates.find((template) => template.name.toLowerCase() === normalizedName) ?? null;
}

export function getCategoryCounts(templates = formTemplates) {
  const counts = new Map();
  for (const template of templates) {
    counts.set(template.categoryId, (counts.get(template.categoryId) ?? 0) + 1);
  }
  return templateCategories.map((category) => ({
    ...category,
    count: counts.get(category.id) ?? 0,
  }));
}

export function filterAndSortTemplates(templates = formTemplates, { category = 'all', sortBy = 'popular' } = {}) {
  const filtered = category === 'all'
    ? [...templates]
    : templates.filter((template) => template.categoryId === category);

  if (sortBy === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    filtered.sort((a, b) => (a.popularRank ?? 999) - (b.popularRank ?? 999));
  }
  return filtered;
}

export function renderFieldsHtml(fields, { endpoint = 'YOUR_CONTACT_FLOW_ENDPOINT', includeHoneypot = false, submitLabel = 'Send message' } = {}) {
  const lines = fields.map((field) => {
    const input = field.type === 'textarea'
      ? `<textarea name="${field.key}"></textarea>`
      : `<input type="${field.type}" name="${field.key}">`;
    return `  <label>\n    ${field.label}\n    ${input}\n  </label>`;
  });

  if (includeHoneypot) {
    lines.push('  <!-- Hidden spam trap (leave blank) -->\n  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">');
  }

  return [
    `<form action="${endpoint}" method="post">`,
    ...lines,
    `  <button type="submit">${submitLabel}</button>`,
    '</form>',
  ].join('\n');
}

export function renderFieldsFetch(fields, { endpoint = 'YOUR_CONTACT_FLOW_ENDPOINT', includeHoneypot = false } = {}) {
  const entries = fields.map((field) => `    ${field.key}: "${field.placeholder}"`);
  if (includeHoneypot) entries.push('    _gotcha: "" // hidden spam trap');

  return [
    `const response = await fetch("${endpoint}", {`,
    '  method: "POST",',
    '  headers: { "Content-Type": "application/json" },',
    '  body: JSON.stringify({',
    entries.join(',\n'),
    '  }),',
    '});',
  ].join('\n');
}

export function renderFieldsReact(fields, { endpoint = 'YOUR_CONTACT_FLOW_ENDPOINT', includeHoneypot = false, submitLabel = 'Send message' } = {}) {
  const jsxFields = fields.map((field) => {
    const control = field.type === 'textarea'
      ? `<textarea name="${field.key}" placeholder="${field.placeholder}" required />`
      : `<input type="${field.type}" name="${field.key}" placeholder="${field.placeholder}" required />`;
    return `      <label>${field.label}${control}</label>`;
  });

  if (includeHoneypot) {
    jsxFields.push('      <input type="text" name="_gotcha" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />');
  }

  return [
    'async function handleSubmit(event) {',
    '  event.preventDefault();',
    '  const data = Object.fromEntries(new FormData(event.currentTarget));',
    `  await fetch("${endpoint}", {`,
    '    method: "POST",',
    '    headers: { "Content-Type": "application/json" },',
    '    body: JSON.stringify(data),',
    '  });',
    '}',
    '',
    'return (',
    '  <form onSubmit={handleSubmit}>',
    ...jsxFields,
    `    <button type="submit">${submitLabel}</button>`,
    '  </form>',
    ');',
  ].join('\n');
}
