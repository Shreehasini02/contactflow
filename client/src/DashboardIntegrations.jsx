import React, { useState } from 'react';
import { PreviewDialog } from './FormsPreview.jsx';

export const dashboardIntegrations = [
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    subtitle: 'A new row per submission',
    description: 'Log every Contact-Flow submission as a new row in Google Sheets using Apps Script, Zapier, or Make.',
    steps: [
      'Create a Google Sheet with columns matching your form fields (e.g. date, name, email, message).',
      'Use Zapier, Make, or a scheduled Google Apps Script calling GET /api/submissions to append new rows.',
      'Or download filtered data anytime using Contact-Flow CSV export.',
    ],
    code: (endpoint) => `// Send submission to Contact-Flow and append to Google Sheets via automation
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Alex", email: "alex@example.com", message: "Row test" })
});`,
  },
  {
    id: 'slack',
    name: 'Slack',
    subtitle: 'Post to a channel',
    description: 'Post instant notifications to a Slack channel whenever someone submits your website form.',
    steps: [
      'Enable Incoming Webhooks in your Slack workspace and choose a target channel.',
      'When your frontend or relay submits to Contact-Flow, forward a formatted summary to your Slack webhook URL.',
      'Include the form name, sender email, and message snippet.',
    ],
    code: (endpoint) => `// Submit to Contact-Flow + notify Slack channel from your backend/worker
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Alex", email: "alex@example.com", message: "Slack alert" })
});`,
  },
  {
    id: 'notion',
    name: 'Notion',
    subtitle: 'Add to a database',
    description: 'Sync Contact-Flow submissions into a Notion database using the Notion API or Zapier/Make.',
    steps: [
      'Create an internal integration in Notion and share your target database with it.',
      'Use your Contact-Flow API endpoint or Zapier/Make to sync rows from GET /api/submissions.',
      'Map fields like name, email, and message to your Notion database properties.',
    ],
    code: (endpoint) => `// Submit to Contact-Flow for storage, then sync to a Notion database
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Alex", email: "alex@example.com", message: "Notion sync" })
});`,
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    subtitle: 'Create contacts',
    description: 'Automatically create or update HubSpot CRM contacts whenever a visitor submits your form.',
    steps: [
      'Copy your live Contact-Flow form endpoint URL below.',
      'Connect HubSpot via Zapier, Make, or a server sync script mapping email, firstname, and company.',
      'Test by sending a submission and checking your HubSpot Contacts list.',
    ],
    code: (endpoint) => `// HubSpot contact payload mapped from a Contact-Flow submission
const contactFlowEndpoint = "${endpoint}";
// Map submission fields: email -> properties.email, name -> properties.firstname`,
  },
  {
    id: 'airtable',
    name: 'Airtable',
    subtitle: 'Add records',
    description: 'Store incoming leads, orders, or applications as structured records in an Airtable base.',
    steps: [
      'Create an Airtable base with fields matching your form inputs.',
      'Use Zapier, Make, or n8n to watch or pull Contact-Flow submissions and create Airtable records.',
      'Use Contact-Flow as your reliable primary inbox in PostgreSQL.',
    ],
    code: (endpoint) => `// Submit structured fields to Contact-Flow for Airtable record creation
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Jordan", email: "jordan@example.com", company: "Northwind" })
});`,
  },
  {
    id: 'mailchimp',
    name: 'Mailchimp',
    subtitle: 'Grow your audience',
    description: 'Add opted-in form signups and waitlist visitors straight to your Mailchimp audience list.',
    steps: [
      'Add an email field (and optional opt-in checkbox) to your HTML or React form.',
      'Point the form to your Contact-Flow endpoint so every signup is saved in PostgreSQL.',
      'Connect Mailchimp via Zapier, Make, or n8n to subscribe new contacts.',
    ],
    code: (endpoint) => `// Capture waitlist/newsletter signup in Contact-Flow before syncing to Mailchimp
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Samira", email: "samira@example.com", newsletter: true })
});`,
  },
  {
    id: 'zapier',
    name: 'Zapier',
    subtitle: 'Connect 5,000+ apps',
    description: 'Trigger Zaps to Slack, Gmail, Google Sheets, Notion, or 5,000+ apps from Contact-Flow submissions.',
    steps: [
      'In Zapier, create a Zap using "Webhooks by Zapier" as the trigger or action.',
      'Point your site or server relay to your Contact-Flow endpoint and forward JSON payloads.',
      'Test the trigger and map name, email, and message into your destination app.',
    ],
    code: (endpoint) => `// POST submission JSON to Contact-Flow and Zapier webhook in parallel
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Alex", email: "alex@example.com", message: "Hi!" })
});`,
  },
  {
    id: 'make',
    name: 'Make',
    subtitle: 'Visual automations',
    description: 'Build multi-step visual scenarios in Make (formerly Integromat) using HTTP and JSON modules.',
    steps: [
      'Create a new Scenario in Make and add an HTTP "Make a request" or Custom Webhook module.',
      'Target your Contact-Flow form endpoint with Content-Type: application/json.',
      'Route parsed JSON fields to Google Sheets, CRM tools, or email alerts.',
    ],
    code: (endpoint) => `// Make HTTP module target URL
POST ${endpoint}
Headers: Content-Type: application/json`,
  },
  {
    id: 'n8n',
    name: 'n8n',
    subtitle: 'Open-source workflows',
    description: 'Self-host workflows in n8n to process, enrich, and route Contact-Flow submissions anywhere.',
    steps: [
      'Add a Webhook or HTTP Request node inside your n8n workflow.',
      'Query GET /api/submissions (or post directly to your form endpoint) to feed your workflow.',
      'Connect downstream nodes for databases, AI summaries, or notifications.',
    ],
    code: (endpoint) => `// n8n HTTP Request node target
POST ${endpoint}
Content-Type: application/json`,
  },
  {
    id: 'discord',
    name: 'Discord',
    subtitle: 'Post to a server',
    description: 'Send form submissions directly to a Discord server channel using Discord Webhooks.',
    steps: [
      'Open Server Settings → Integrations → Webhooks in Discord and copy your webhook URL.',
      'Forward submission payloads via Make, Zapier, n8n, or your own backend relay.',
      'Save every submission safely in Contact-Flow PostgreSQL at the same time.',
    ],
    code: (endpoint) => `// Store in Contact-Flow and post summary to a Discord channel
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Taylor", email: "taylor@example.com", message: "Discord alert" })
});`,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    subtitle: 'Message a chat',
    description: 'Send instant Telegram bot messages to a personal chat or team channel on new form leads.',
    steps: [
      'Create a bot with @BotFather on Telegram and copy your bot token and chat ID.',
      'When your frontend or relay submits to Contact-Flow, also post the summary to Telegram sendMessage.',
      'Include your form name and sender email in the alert text.',
    ],
    code: (endpoint) => `// Forward form message to Contact-Flow + Telegram Bot API
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Visitor", email: "visitor@example.com", message: "New lead" })
});`,
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    subtitle: 'Instant alerts',
    description: 'Receive instant WhatsApp Business alerts when high-priority leads or orders arrive.',
    steps: [
      'Connect WhatsApp Cloud API (Meta) or a Zapier/Make WhatsApp integration.',
      'Pair your Contact-Flow form endpoint with an approved WhatsApp notification template.',
      'Include order ID, customer name, and phone fields for immediate follow-up.',
    ],
    code: (endpoint) => `// Submit lead to Contact-Flow for storage + trigger WhatsApp alert
await fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Maya", phone: "+15550109", message: "Requesting callback" })
});`,
  },
];

function IntegrationIcon({ id }) {
  switch (id) {
    case 'google-sheets':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M6 3h8l4 4v14H6V3z" strokeLinejoin="round" />
          <path d="M9 12h6M9 15.5h6M12 10v8" strokeLinecap="round" />
        </svg>
      );
    case 'slack':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
          <path d="M9 4v16M15 4v16M4 9h16M4 15h16" strokeLinecap="round" />
        </svg>
      );
    case 'notion':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M9 16V8l6 8V8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'hubspot':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <circle cx="18" cy="6" r="1.8" />
          <circle cx="6" cy="17" r="1.8" />
          <circle cx="18" cy="17" r="1.8" />
          <path d="M14.2 9.8L16.7 7.3M9.8 14.2L7.3 15.8M14.2 14.2L16.7 15.8" strokeLinecap="round" />
        </svg>
      );
    case 'airtable':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M12 4L4 8l8 4 8-4-8-4z" strokeLinejoin="round" />
          <path d="M4 12.5l7.5 3.5V20L4 16.5v-4zM20 12.5l-6.5 3V20l6.5-3.5v-4z" strokeLinejoin="round" />
        </svg>
      );
    case 'mailchimp':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="4" y="6" width="16" height="12" rx="2" />
          <path d="M4.5 7l7.5 6 7.5-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'zapier':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
          <path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3L6.3 17.7" strokeLinecap="round" />
        </svg>
      );
    case 'make':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
          <rect x="4" y="6" width="3.5" height="12" rx="1" transform="rotate(-12 5.75 12)" />
          <rect x="10.2" y="6" width="3.5" height="12" rx="1" />
          <rect x="16.5" y="6" width="3.5" height="12" rx="1" />
        </svg>
      );
    case 'n8n':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="5.5" cy="12" r="2" />
          <circle cx="12" cy="7.5" r="2" />
          <circle cx="12" cy="16.5" r="2" />
          <circle cx="18.5" cy="12" r="2" />
          <path d="M7.3 11l3-2.4M7.3 13l3 2.4M13.8 8.6l3 2.4M13.8 15.4l3-2.4" strokeLinecap="round" />
        </svg>
      );
    case 'discord':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M6.5 7.5c3.5-1.5 7.5-1.5 11 0l1.5 8.5c-2 1.5-4 2-6 2h-2c-2 0-4-.5-6-2l1.5-8.5z" strokeLinejoin="round" />
          <circle cx="9.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M21 4L3 11.2l6.2 2.4L18 7.5l-6.6 7.4L16.8 20L21 4z" strokeLinejoin="round" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M20 11.6a8 8 0 0 1-11.8 7L4 20l1.4-4A8 8 0 1 1 20 11.6z" strokeLinejoin="round" />
          <path d="M9.5 9.2c.3-.5.7-.5 1-.2l.9 1.2c.2.3.1.6-.1.9l-.4.5a5.5 5.5 0 0 0 2.6 2.6l.5-.4c.3-.2.6-.3.9-.1l1.2.9c.3.3.3.7-.2 1-.8.6-2 .5-3.4-.3a8.8 8.8 0 0 1-3.3-3.3c-.8-1.4-.9-2.6-.3-3.4z" />
        </svg>
      );
    default:
      return null;
  }
}

export default function DashboardIntegrations({
  forms = [],
  onNavigate,
  columns = 4,
  endpointOverride = '',
  showGuideLink = true,
  sectionLabel = 'SEND SUBMISSIONS TO',
}) {
  const [selected, setSelected] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';
  const targetForm = forms[0] ?? null;
  const endpoint = endpointOverride || (targetForm
    ? `${origin}/api/submit/${targetForm.id}`
    : `${origin}/api/submit/YOUR_FORM_ID`);

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Copied.');
    } catch {
      setCopyStatus('Copy unavailable. Select the text to copy it.');
    }
  }

  return (
    <section className="recent-section" aria-labelledby="dashboard-integrations-title">
      <div className="integrations-card">
        <div className="integrations-card-header">
          <h2 id="dashboard-integrations-title" className="integrations-eyebrow">{sectionLabel}</h2>
          {showGuideLink && (
            <button type="button" className="preview-link integrations-guide-link" onClick={() => onNavigate('integration')}>
              Integration guide →
            </button>
          )}
        </div>

        <div className={`integrations-grid ${columns === 4 ? 'integrations-grid-4' : ''}`}>
          {dashboardIntegrations.map((item) => (
            <button
              key={item.id}
              type="button"
              className="integration-item"
              onClick={() => {
                setSelected(item);
                setCopyStatus('');
              }}
            >
              <span className="integration-icon-box">
                <IntegrationIcon id={item.id} />
              </span>
              <span className="integration-text">
                <span className="integration-name">{item.name}</span>
                <span className="integration-subtitle">{item.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <PreviewDialog title={`Connect ${selected.name}`} onClose={() => setSelected(null)}>
          <p className="dialog-description">{selected.description}</p>
          <ol className="integration-steps">
            {selected.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <pre className="code-example modal-code-example"><code>{selected.code(endpoint)}</code></pre>
          {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => copyText(selected.code(endpoint))}>
              Copy snippet
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setSelected(null);
                onNavigate('profile');
              }}
            >
              API keys
            </button>
            {showGuideLink && (
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setSelected(null);
                  onNavigate('integration');
                }}
              >
                Open full guide
              </button>
            )}
          </div>
        </PreviewDialog>
      )}
    </section>
  );
}
