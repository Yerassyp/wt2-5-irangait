import { VALIDATION_LIMITS } from './validate.js';

const CATEGORY_META = Object.freeze({
  standard: {
    cssClass: 'badge-standard',
    label: 'Standard Rate (0% discount)',
  },
  discounted: {
    cssClass: 'badge-discounted',
    label: 'Discounted Tier (10%–29% off)',
  },
  'best-value': {
    cssClass: 'badge-best-value',
    label: 'Best Value Tier (30%+ off)',
  },
});

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatMoney(amount) {
  return `${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} KZT`;
}

function renderCategoryBadge(category) {
  const meta = CATEGORY_META[category] || {
    cssClass: 'badge-standard',
    label: escapeHtml(category || 'Unknown'),
  };
  return `<span class="category-badge ${meta.cssClass}">${escapeHtml(meta.label)}</span>`;
}

function renderLayout({ title, activeNav = '', eyebrow, headingHtml, description, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} | Event Ticketing</title>
  <link rel="stylesheet" href="/style.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>

  <header class="site-header">
    <nav class="navbar container" aria-label="Main navigation">
      <a class="navbar-brand" href="/">Event Ticketing<span class="brand-dot">.</span></a>
      <ul class="navbar-nav">
        <li><a class="nav-link${activeNav === 'home' ? ' active' : ''}" href="/"${activeNav === 'home' ? ' aria-current="page"' : ''}>Calculator</a></li>
        <li><a class="nav-link${activeNav === 'about' ? ' active' : ''}" href="/about"${activeNav === 'about' ? ' aria-current="page"' : ''}>About</a></li>
        <li><a class="nav-link" href="/api/history">History JSON</a></li>
        <li><a class="nav-link" href="/api/history.csv">Export CSV</a></li>
      </ul>
    </nav>
  </header>

  <main id="main-content">
    <div class="container">
      <div class="page-header">
        <p class="eyebrow">${escapeHtml(eyebrow)}</p>
        <h1>${headingHtml}</h1>
        <p class="page-description">${escapeHtml(description)}</p>
      </div>
      ${bodyHtml}
    </div>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <p class="footer-name">Yerassyl Irangait<span class="brand-dot">.</span> &middot; Student ID: 251743</p>
        <p class="footer-copy">&copy; 2026 Yerassyl Irangait. Web Technologies 2 (Back End) &middot; Assignment 1.</p>
      </div>
      <nav class="footer-links" aria-label="Footer navigation">
        <a href="/">Calculator</a>
        <a href="/about">About</a>
        <a href="/api/history">History JSON</a>
        <a href="/api/history.csv">Export CSV</a>
      </nav>
    </div>
  </footer>
</body>
</html>`;
}

/**
 * Renders the form page with preserved raw user inputs and validation error messages (HTTP 400).
 */
export function renderFormWithErrorsPage({ values = {}, errors = {} }) {
  const selectedBuyer = String(values.buyerType ?? 'regular').trim().toLowerCase();
  const errorItems = Object.entries(errors)
    .map(([field, msg]) => `<li><strong>${escapeHtml(field)}:</strong> ${escapeHtml(msg)}</li>`)
    .join('');

  const bodyHtml = `
    <section class="card">
      <h2>Correct Order Parameters</h2>
      <div class="error-banner" role="alert">
        <strong>Please fix the following validation errors:</strong>
        <ul>${errorItems}</ul>
      </div>

      <form action="/calculate" method="POST">
        <div class="form-grid">
          <div class="field-group${errors.basePrice ? ' has-error' : ''}">
            <label for="basePrice">Base Ticket Price (KZT)</label>
            <input
              type="number"
              id="basePrice"
              name="basePrice"
              min="${VALIDATION_LIMITS.basePrice.min}"
              max="${VALIDATION_LIMITS.basePrice.max}"
              step="0.01"
              value="${escapeHtml(values.basePrice ?? '')}"
              required
            />
            ${errors.basePrice ? `<span class="field-error">${escapeHtml(errors.basePrice)}</span>` : '<small class="hint">Range: 1 to 1,000,000 KZT</small>'}
          </div>

          <div class="field-group${errors.quantity ? ' has-error' : ''}">
            <label for="quantity">Ticket Quantity</label>
            <input
              type="number"
              id="quantity"
              name="quantity"
              min="${VALIDATION_LIMITS.quantity.min}"
              max="${VALIDATION_LIMITS.quantity.max}"
              step="1"
              value="${escapeHtml(values.quantity ?? '')}"
              required
            />
            ${errors.quantity ? `<span class="field-error">${escapeHtml(errors.quantity)}</span>` : '<small class="hint">Whole number 1–100</small>'}
          </div>

          <div class="field-group${errors.buyerType ? ' has-error' : ''}">
            <label for="buyerType">Buyer Category</label>
            <select id="buyerType" name="buyerType" required>
              <option value="regular"${selectedBuyer === 'regular' ? ' selected' : ''}>Regular (0% discount)</option>
              <option value="student"${selectedBuyer === 'student' ? ' selected' : ''}>Student (-20% discount)</option>
              <option value="senior"${selectedBuyer === 'senior' ? ' selected' : ''}>Senior (-30% discount)</option>
            </select>
            ${errors.buyerType ? `<span class="field-error">${escapeHtml(errors.buyerType)}</span>` : '<small class="hint">Select attendee pricing category</small>'}
          </div>

          <div class="field-group${errors.daysBeforeEvent ? ' has-error' : ''}">
            <label for="daysBeforeEvent">Days Before Event</label>
            <input
              type="number"
              id="daysBeforeEvent"
              name="daysBeforeEvent"
              min="${VALIDATION_LIMITS.daysBeforeEvent.min}"
              max="${VALIDATION_LIMITS.daysBeforeEvent.max}"
              step="1"
              value="${escapeHtml(values.daysBeforeEvent ?? '')}"
              required
            />
            ${errors.daysBeforeEvent ? `<span class="field-error">${escapeHtml(errors.daysBeforeEvent)}</span>` : '<small class="hint">Whole number 0–365</small>'}
          </div>
        </div>

        <div class="btn-row">
          <button type="submit" class="btn btn-primary">Recalculate Total Price <span aria-hidden="true">&rarr;</span></button>
          <a href="/" class="btn btn-outline-primary">Reset Form</a>
        </div>
      </form>
    </section>
  `;

  return renderLayout({
    title: 'Validation Error',
    activeNav: 'home',
    eyebrow: 'Variant 5 · Input Check (HTTP 400)',
    headingHtml: 'Validation <span class="accent-text">Error.</span>',
    description: 'Your entered values have been preserved below so you can fix the highlighted fields.',
    bodyHtml,
  });
}

/**
 * Renders the calculation result page alongside the last 10 persisted history records (HTTP 200).
 */
export function renderResultPage({ record, recentHistory = [] }) {
  const { input, result, createdAt } = record;

  const discountTagsHtml =
    result.discountsApplied.length > 0
      ? result.discountsApplied.map((d) => `<li>${escapeHtml(d.label)}</li>`).join('')
      : '<li>No discounts applied (Standard rate)</li>';

  const historyRowsHtml =
    recentHistory.length > 0
      ? recentHistory
          .map(
            (item) => `
            <tr>
              <td>${escapeHtml(item.createdAt)}</td>
              <td>${escapeHtml(item.input.buyerType)}</td>
              <td>${escapeHtml(item.input.quantity)} &times; ${formatMoney(item.input.basePrice)}</td>
              <td>${escapeHtml(item.input.daysBeforeEvent)} d</td>
              <td>-${escapeHtml(item.result.totalDiscountPercent)}%</td>
              <td><strong>${formatMoney(item.result.total)}</strong></td>
              <td>${renderCategoryBadge(item.result.category)}</td>
            </tr>`,
          )
          .join('')
      : '<tr><td colspan="7">No history records available yet.</td></tr>';

  const bodyHtml = `
    <section class="card">
      <div class="card-header-row">
        <h2>Ticket Calculation Summary</h2>
        ${renderCategoryBadge(result.category)}
      </div>
      <p class="section-description">
        Calculated at ${escapeHtml(createdAt)} &middot; ID: <code>${escapeHtml(record.id)}</code>
      </p>

      <div class="summary-grid">
        <div class="metric-box">
          <span class="metric-label">Final Total (incl. 5% fee)</span>
          <span class="metric-value">${formatMoney(result.total)}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Price per Ticket</span>
          <span class="metric-value">${formatMoney(result.pricePerTicket)}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Total Discount</span>
          <span class="metric-value">-${escapeHtml(result.totalDiscountPercent)}%</span>
        </div>
      </div>

      <dl class="details-list">
        <div>
          <dt>Submitted Inputs</dt>
          <dd>${escapeHtml(input.quantity)} ticket(s) &times; ${formatMoney(input.basePrice)} &middot; Buyer: ${escapeHtml(input.buyerType)} &middot; Lead time: ${escapeHtml(input.daysBeforeEvent)} day(s)</dd>
        </div>
        <div>
          <dt>Discounted Unit Price (before 5% fee)</dt>
          <dd>${formatMoney(result.discountedUnitPrice)}</dd>
        </div>
        <div>
          <dt>Subtotal (before 5% fee)</dt>
          <dd>${formatMoney(result.subtotalBeforeFee)}</dd>
        </div>
        <div>
          <dt>Platform Service Fee (5%)</dt>
          <dd>${formatMoney(result.serviceFee)}</dd>
        </div>
      </dl>

      <ul class="tech-tags" aria-label="Applied discounts">
        ${discountTagsHtml}
      </ul>

      <div class="btn-row">
        <a href="/" class="btn btn-primary">Calculate again <span aria-hidden="true">&rarr;</span></a>
        <a href="#recent-history" class="btn btn-outline-primary">Last 10 Calculations</a>
        <a href="/api/history.csv" class="btn btn-outline-primary">Download CSV</a>
      </div>
    </section>

    <section class="card" id="recent-history">
      <h2>Last 10 Calculations</h2>
      <p class="section-description">
        Rendered from <code>data/history.json</code> (newest entries first).
      </p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Timestamp (UTC)</th>
              <th>Buyer</th>
              <th>Order</th>
              <th>Lead Time</th>
              <th>Discount</th>
              <th>Total</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            ${historyRowsHtml}
          </tbody>
        </table>
      </div>
    </section>
  `;

  return renderLayout({
    title: 'Calculation Result',
    activeNav: 'home',
    eyebrow: 'Variant 5 · Calculation Complete',
    headingHtml: 'Order <span class="accent-text">Result.</span>',
    description: 'Detailed price breakdown, applied discounts, and recent calculation history.',
    bodyHtml,
  });
}

/**
 * Renders the /about page with student metadata and variant details (HTTP 200).
 */
export function renderAboutPage() {
  const bodyHtml = `
    <section class="card">
      <h2>Project &amp; Student Information</h2>
      <dl class="details-list">
        <div>
          <dt>Student Full Name</dt>
          <dd>Yerassyl Irangait</dd>
        </div>
        <div>
          <dt>Student ID</dt>
          <dd>251743</dd>
        </div>
        <div>
          <dt>Course &amp; University</dt>
          <dd>Web Technologies 2 (Back End) &middot; WT (B) 1208 &middot; Astana IT University</dd>
        </div>
        <div>
          <dt>Assignment</dt>
          <dd>Assignment 1 — Server-Side Programming Fundamentals with Node.js</dd>
        </div>
        <div>
          <dt>Domain Variant</dt>
          <dd>Variant 5 — Event Ticketing (Ticket Price Calculator)</dd>
        </div>
      </dl>

      <ul class="tech-tags" aria-label="Technologies used">
        <li>node:http</li>
        <li>node:fs/promises</li>
        <li>node:test</li>
        <li>ES Modules</li>
        <li>Map Router</li>
        <li>10 KB Stream Guard</li>
        <li>Promise Write Queue</li>
        <li>CSV Export</li>
      </ul>

      <div class="btn-row">
        <a href="/" class="btn btn-primary">Open Calculator <span aria-hidden="true">&rarr;</span></a>
        <a href="/api/history" class="btn btn-outline-primary">Inspect JSON History</a>
      </div>
    </section>
  `;

  return renderLayout({
    title: 'About',
    activeNav: 'about',
    eyebrow: 'Variant 5 · Documentation',
    headingHtml: 'About This <span class="accent-text">Project.</span>',
    description: 'Student attribution, variant specification, and server architecture.',
    bodyHtml,
  });
}

/**
 * Renders unified HTML error pages (404, 405, 413, 500) with the required footer.
 */
export function renderErrorPage({ statusCode, title, message }) {
  const bodyHtml = `
    <section class="card">
      <h2>${escapeHtml(statusCode)} — ${escapeHtml(title)}</h2>
      <p class="section-description">${escapeHtml(message)}</p>
      <div class="btn-row">
        <a href="/" class="btn btn-primary">Return to Calculator <span aria-hidden="true">&rarr;</span></a>
        <a href="/about" class="btn btn-outline-primary">About Project</a>
      </div>
    </section>
  `;

  return renderLayout({
    title: `${statusCode} ${title}`,
    eyebrow: `Error ${statusCode}`,
    headingHtml: `${escapeHtml(statusCode)} <span class="accent-text">${escapeHtml(title)}.</span>`,
    description: message,
    bodyHtml,
  });
}