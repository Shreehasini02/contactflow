import React, { useState } from 'react';
import LandingFormDemo from './LandingFormDemo.jsx';
import TemplateGallery from './TemplateGallery.jsx';
import './landing.css';

const compatibilityStack = [
  'Plain HTML',
  'React',
  'Vite',
  'Next.js',
  'JavaScript fetch',
  'Static Sites',
  'cURL & APIs',
];

const featureCards = [
  [
    'One endpoint for any form',
    'Point your HTML form action or fetch() call at /api/submit/:formId. Accepts both JSON and URL-encoded browser submissions.',
    'integration',
    'Open guide →',
  ],
  [
    'No-CAPTCHA spam protection',
    'Automatic honeypot (_gotcha) filtering and per-IP rate limiting silently block bots without slowing down real visitors.',
    'integration',
    'See how →',
  ],
  [
    'Live submission inbox',
    'Search across every custom JSON field in PostgreSQL, filter by form, inspect details, and delete entries anytime.',
    'submissions',
    'Open inbox →',
  ],
  [
    'Real-time analytics',
    'Track total forms, active forms, total submissions, recent activity, and a 7-day chart in your local timezone.',
    'dashboard',
    'Open dashboard →',
  ],
  [
    'API keys & secure sessions',
    'HttpOnly signed session cookies, scrypt password hashing, and SHA-256 hashed API keys with one-click revocation.',
    'profile',
    'Manage keys →',
  ],
  [
    'CSV export & redirects',
    'Download filtered, formula-safe CSV exports directly from PostgreSQL and redirect HTML forms with _redirect.',
    'submissions',
    'Export data →',
  ],
];

const useCases = [
  ['Shopping & orders', 'Collect product choices, quantities, shipping addresses, and order notes in one clean inbox.'],
  ['Payment confirmations', 'Track invoice numbers, amounts paid, and transaction references without risky card inputs.'],
  ['Registrations & applications', 'Handle event signups, workshops, and candidate applications with portfolio links.'],
  ['Real estate inquiries', 'Capture buyer leads, property IDs, budget ranges, and preferred viewing dates.'],
];

const faqItems = [
  [
    'How does Contact-Flow work?',
    'Create a form in your workspace to get a unique endpoint (/api/submit/<formId>). Point any HTML <form> or fetch() request to that URL and submissions are stored directly in PostgreSQL.',
  ],
  [
    'Does it include spam protection without CAPTCHAs?',
    'Yes. Add a hidden <input type="text" name="_gotcha"> field to catch bots silently, and built-in per-IP rate limiting protects your endpoint from submission floods.',
  ],
  [
    'Can I redirect visitors to my own Thank You page?',
    'Yes. Include a hidden _redirect field with a safe relative path (like /thanks) or an http(s) URL in standard HTML form submissions.',
  ],
  [
    'What fields does Contact-Flow accept?',
    'Any flat field names you send — name, email, message, company, phone, subject, or custom fields (up to 50 fields per submission) — stored as structured JSON in PostgreSQL.',
  ],
  [
    'Are submissions safe to export?',
    'Yes. CSV exports are generated directly from PostgreSQL with your active search and form filters applied, including quoting and spreadsheet formula-injection protection.',
  ],
  [
    'Can I restrict access with an API key?',
    'Yes. You can create SHA-256 hashed API keys inside Account settings. If a request includes X-API-Key or Authorization: Bearer, Contact-Flow verifies that the key is active and belongs to the form owner.',
  ],
];

export default function LandingHero({ user, onNavigate, onAccount, onUseTemplate }) {
  const [selectedTemplateId, setSelectedTemplateId] = useState('custom');

  function openTemplateInBuilder(templateId) {
    setSelectedTemplateId(templateId);
    const builder = document.getElementById('demo-title');
    if (builder) builder.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="landing">
      <header className="landing-header">
        <div className="brand"><span className="brand-mark" aria-hidden="true">C</span> Contact-Flow</div>
        <nav className="landing-nav" aria-label="Landing navigation">
          <button type="button" className="nav-link-btn" onClick={() => onNavigate('templates')}>Templates</button>
          <a href="#demo-title">Builder</a>
          <a href="#features-title">Features</a>
          <a href="#pricing-title">Plans</a>
          <a href="#faq-title">FAQ</a>
        </nav>
        {user ? (
          <button type="button" className="secondary-button" onClick={() => onNavigate('dashboard')}>Open workspace</button>
        ) : (
          <div className="header-actions">
            <button type="button" className="secondary-button" onClick={() => onAccount('login')}>Log in</button>
          </div>
        )}
      </header>
      <main>
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow hero-pill">LIVE FORM BACKEND · POSTGRESQL + EXPRESS</div>
            <h1 id="hero-title">One endpoint for every website form.</h1>
            <p>
              Point any HTML form or React app to Contact-Flow. Start with templates for shopping,
              payments, registrations, applications, or real estate — capture submissions safely in PostgreSQL.
            </p>
            <div className="hero-actions">
              <button type="button" className="primary-button" onClick={() => onNavigate(user ? 'dashboard' : 'account', user ? 'login' : 'register')}>
                {user ? 'Open workspace →' : 'Get started free →'}
              </button>
              <button type="button" className="secondary-button" onClick={() => onNavigate('templates')}>Browse templates</button>
            </div>
            <ul className="hero-badges" aria-label="Key capabilities">
              <li>✓ No CAPTCHA spam trap</li>
              <li>✓ JSON & HTML forms</li>
              <li>✓ Instant CSV export</li>
              <li>✓ API key security</li>
            </ul>
          </div>
          <div className="hero-illustration" aria-hidden="true">
            <div className="hero-window">
              <div className="window-bar"><span /><span /><span /><span className="window-url">POST /api/submit/website-contact</span></div>
              <div className="window-content">
                <div className="window-top">
                  <div>
                    <div className="panel-label">LIVE WORKSPACE</div>
                    <div className="window-title">Submissions</div>
                  </div>
                  <span className="window-status">Active</span>
                </div>
                <div className="window-row"><span className="window-icon">↗</span><span>Order #204 · Shopping form</span><span className="window-pill">Saved</span></div>
                <div className="window-row"><span className="window-icon">↗</span><span>Maya Lin · Property inquiry</span><span className="window-pill">Saved</span></div>
                <div className="window-row window-row-muted"><span className="window-icon">×</span><span>Bot blocked via _gotcha</span><span className="window-pill-muted">Filtered</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="compat-strip" aria-label="Works with">
          <span className="compat-label">WORKS WITH</span>
          <div className="compat-items">
            {compatibilityStack.map((item) => (
              <span className="compat-chip" key={item}>{item}</span>
            ))}
          </div>
        </section>

        <TemplateGallery
          onPreviewInBuilder={openTemplateInBuilder}
          onUseTemplate={(template) => (onUseTemplate ? onUseTemplate(template) : onNavigate('forms'))}
        />

        <LandingFormDemo activeTemplateId={selectedTemplateId} onTemplateChange={setSelectedTemplateId} />

        <section className="landing-features" aria-labelledby="features-title">
          <div className="eyebrow">BUILT FOR DEVELOPERS</div>
          <h2 id="features-title">Everything a form backend needs</h2>
          <p className="how-intro">Inspired by modern form backends like Splitforms and Formspree — running on your own PostgreSQL database.</p>
          <div className="feature-grid">
            {featureCards.map(([title, description, page, cta]) => (
              <article className="feature-card" key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
                <button type="button" className="preview-link" onClick={() => onNavigate(page)}>{cta}</button>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-how" aria-labelledby="how-title">
          <div className="eyebrow">HOW IT WORKS</div>
          <h2 id="how-title">From HTML form to inbox in 3 steps</h2>
          <p className="how-intro">No SMTP configuration, no email server failures, and no backend boilerplate.</p>
          <ol className="how-grid">
            {[
              ['Create a form', 'Name your form in the dashboard and Contact-Flow immediately generates a dedicated endpoint URL.'],
              ['Connect your website', 'Paste the live HTML, fetch(), or React snippet into your site — optionally add _gotcha or _redirect.'],
              ['Review & export', 'Search every submission from PostgreSQL, watch 7-day activity charts, and download clean CSV files.'],
            ].map(([title, description], index) => (
              <li className="how-card" key={title}>
                <span className="how-number" aria-hidden="true">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-use-cases" aria-labelledby="use-cases-title">
          <div className="eyebrow">USE CASES</div>
          <h2 id="use-cases-title">Built for every kind of form</h2>
          <div className="use-case-grid">
            {useCases.map(([title, description]) => (
              <article className="how-card" key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-pricing" aria-labelledby="pricing-title">
          <div className="eyebrow">PLANS</div>
          <h2 id="pricing-title">Simple, transparent setup</h2>
          <p className="how-intro">Run Contact-Flow for your own projects today with full PostgreSQL ownership.</p>
          <div className="pricing-grid">
            <article className="pricing-card pricing-card-featured">
              <h3>Developer</h3>
              <p className="plan-price">Free · Self-hosted</p>
              <p>Everything built into this workspace, backed by your Neon PostgreSQL database.</p>
              <ul className="plan-list">
                <li>✓ Unlimited forms & custom fields</li>
                <li>✓ JSON & URL-encoded HTML endpoints</li>
                <li>✓ Honeypot spam trap & rate limiting</li>
                <li>✓ Database search, analytics & CSV export</li>
                <li>✓ API key management & secure sessions</li>
              </ul>
              <button
                type="button"
                className="primary-button pricing-action"
                onClick={() => onNavigate(user ? 'dashboard' : 'account', user ? 'login' : 'register')}
              >
                {user ? 'Open workspace →' : 'Create free account →'}
              </button>
            </article>
            <article className="pricing-card">
              <h3>Team</h3>
              <p className="plan-price">Planned</p>
              <p>Collaborative features under consideration for future releases.</p>
              <ul className="plan-list">
                <li>• Shared team workspaces & roles</li>
                <li>• Webhook & Slack notifications</li>
                <li>• Instant email alerts</li>
                <li>• File attachment uploads</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="landing-faq" aria-labelledby="faq-title">
          <div className="eyebrow">HELP</div>
          <h2 id="faq-title">Frequently asked questions</h2>
          <div className="faq-list">
            {faqItems.map(([question, answer]) => (
              <details key={question}><summary>{question}</summary><p>{answer}</p></details>
            ))}
          </div>
        </section>

        <section className="landing-cta" aria-labelledby="cta-title">
          <div className="cta-banner">
            <div className="panel-label">READY TO COLLECT SUBMISSIONS?</div>
            <h2 id="cta-title">Start receiving real messages in minutes.</h2>
            <p>Create an account, generate your first form endpoint, and keep every lead safely in PostgreSQL.</p>
            <div className="hero-actions cta-actions">
              <button
                type="button"
                className="cta-primary"
                onClick={() => onNavigate(user ? 'dashboard' : 'account', user ? 'login' : 'register')}
              >
                {user ? 'Open workspace →' : 'Create your account →'}
              </button>
              {!user && (
                <button type="button" className="cta-secondary" onClick={() => onAccount('login')}>Log in</button>
              )}
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="brand"><span className="brand-mark" aria-hidden="true">C</span> Contact-Flow</div>
          <nav aria-label="Landing page sections">
            <a href="#demo-title">Builder</a>
            <a href="#features-title">Features</a>
            <a href="#how-title">How it works</a>
            <a href="#pricing-title">Plans</a>
            <a href="#faq-title">FAQ</a>
            <button type="button" onClick={() => (user ? onNavigate('dashboard') : onAccount('login'))}>
              {user ? 'Workspace' : 'Log in'}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
