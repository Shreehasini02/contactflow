import { renderFieldsFetch, renderFieldsHtml, renderFieldsReact } from './formTemplates.js';

export const demoFields = [
  { key: 'name', label: 'Name', type: 'text', placeholder: 'Your name' },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
  { key: 'subject', label: 'Subject', type: 'text', placeholder: 'How can we help?' },
  { key: 'phone', label: 'Phone', type: 'tel', placeholder: '+1 (555) 000-0000' },
  { key: 'company', label: 'Company', type: 'text', placeholder: 'Company name' },
  { key: 'message', label: 'Message', type: 'textarea', placeholder: 'Your message' },
];

export const demoEndpointPlaceholder = 'YOUR_CONTACT_FLOW_ENDPOINT';

export function demoFormMarkup(selectedKeys, { includeHoneypot = false } = {}) {
  const fields = demoFields.filter((field) => selectedKeys.includes(field.key));
  return renderFieldsHtml(fields, { endpoint: demoEndpointPlaceholder, includeHoneypot });
}

export function demoFetchMarkup(selectedKeys, { includeHoneypot = false } = {}) {
  const fields = demoFields.filter((field) => selectedKeys.includes(field.key));
  return renderFieldsFetch(fields, { endpoint: demoEndpointPlaceholder, includeHoneypot });
}

export function demoReactMarkup(selectedKeys, { includeHoneypot = false } = {}) {
  const fields = demoFields.filter((field) => selectedKeys.includes(field.key));
  return renderFieldsReact(fields, { endpoint: demoEndpointPlaceholder, includeHoneypot });
}
