'use strict';

/**
 * app.js — frontend logic for the Feedback Triage Tool.
 *
 * The browser's job is deliberately small: collect text, call
 * /api/analyze, render theme cards. All exactness (dedupe, cap,
 * counting, quote verification) happens server-side in
 * lib/triage.js, so the numbers on screen are never computed from
 * anything the model merely claimed.
 */

const input = document.getElementById('comments-input');
const analyzeBtn = document.getElementById('analyze-btn');
const sampleBtn = document.getElementById('sample-btn');
const clearBtn = document.getElementById('clear-btn');
const copyBtn = document.getElementById('copy-btn');
const countEl = document.getElementById('comment-count');
const statusEl = document.getElementById('status');
const errorBanner = document.getElementById('error-banner');
const noticeBanner = document.getElementById('notice-banner');
const resultsSection = document.getElementById('results-section');
const themeCards = document.getElementById('theme-cards');
const resultsMeta = document.getElementById('results-meta');

let lastResult = null; // kept for the Copy Summary button
let sampleLoaded = false; // true while the box holds the sample set

/* Lightweight client-side count for UX only (enable/disable the
   button, show a live count). The server re-counts authoritatively
   after dedupe, and its numbers are what get displayed. */
function countLines(text) {
  return text.split(/\r\n|\r|\n/).filter((line) => line.trim() !== '').length;
}

function refreshInputState() {
  const n = countLines(input.value);
  countEl.textContent =
    n === 1 ? '1 comment' : n + ' comments' + (n > 200 ? ' (first 200 will be processed)' : '');
  analyzeBtn.disabled = n === 0;
}

function setStatus(message) {
  statusEl.textContent = message;
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.hidden = false;
}

function showNotice(message) {
  noticeBanner.textContent = message;
  noticeBanner.hidden = false;
}

function clearBanners() {
  errorBanner.hidden = true;
  noticeBanner.hidden = true;
}

function renderResults(result) {
  lastResult = result;
  themeCards.innerHTML = '';

  result.themes.forEach((theme) => {
    const card = document.createElement('article');
    card.className = 'theme-card';

    const title = document.createElement('h3');
    title.textContent = theme.label;

    const count = document.createElement('p');
    count.className = 'theme-count';
    count.textContent =
      theme.count + (theme.count === 1 ? ' comment' : ' comments');

    // textContent (never innerHTML) for model/user-derived strings:
    // pasted feedback is untrusted and must not become markup.
    const quote = document.createElement('blockquote');
    quote.textContent = '\u201C' + theme.quote + '\u201D';

    card.append(title, count, quote);
    themeCards.appendChild(card);
  });

  const meta = result.meta || {};
  let metaText =
    'Analyzed ' + meta.processedCount + ' unique comments.';
  if (meta.offlineFallback) {
    metaText += ' Showing pre-computed sample results (live analysis unavailable).';
  } else if (typeof meta.quotesVerifiedFirstPass === 'number') {
    metaText +=
      ' Quotes verified verbatim on first pass: ' +
      meta.quotesVerifiedFirstPass +
      '; replaced with the full comment to guarantee accuracy: ' +
      meta.quotesFallback +
      '.';
  }
  resultsMeta.textContent = metaText;

  resultsSection.hidden = false;
}

async function analyze() {
  clearBanners();
  setStatus('Analyzing… grouping themes and verifying quotes.');
  analyzeBtn.disabled = true;

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: input.value }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      // Rate-limited while demoing the sample set? Show the
      // pre-computed sample results instead of a dead end.
      if (response.status === 429 && sampleLoaded) {
        renderResults(window.SAMPLE_RESULTS);
        showNotice(
          'Live analysis is rate-limited right now, so these are the ' +
            'pre-computed results for the sample data. Your text is untouched.'
        );
        setStatus('Showing pre-computed sample results.');
        return;
      }
      // Error path: pasted text stays exactly as the user left it.
      showError(data.error || 'Something went wrong. Please try again.');
      setStatus('');
      return;
    }

    if (data.meta && data.meta.truncated) {
      showNotice(
        'Showing results for the first 200 of ' +
          data.meta.totalUnique +
          ' unique comments.'
      );
    }
    renderResults(data);
    setStatus('Done. ' + data.themes.length + ' themes found.');
  } catch (err) {
    showError('Network error — could not reach the analysis service. Your text is still in the box.');
    setStatus('');
  } finally {
    refreshInputState();
  }
}

function loadSample() {
  input.value = window.SAMPLE_COMMENTS.map((c) => c.text).join('\n');
  sampleLoaded = true;
  clearBanners();
  refreshInputState();
  setStatus('Sample feedback loaded — 50 comments. Hit Analyze Feedback.');
  input.focus();
}

function clearAll() {
  input.value = '';
  sampleLoaded = false;
  lastResult = null;
  resultsSection.hidden = true;
  clearBanners();
  setStatus('');
  refreshInputState();
  input.focus();
}

async function copySummary() {
  if (!lastResult) return;
  const lines = lastResult.themes.map(
    (t) => t.label + ' (' + t.count + ' comments): "' + t.quote + '"'
  );
  const text =
    'Top feedback themes\n' +
    lines.join('\n') +
    '\n\nNote: a single comment can mention multiple themes, so counts may sum to more than the total comment count.';

  try {
    await navigator.clipboard.writeText(text);
    setStatus('Summary copied to clipboard.');
  } catch (err) {
    setStatus('Copy failed — your browser blocked clipboard access.');
  }
}

input.addEventListener('input', () => {
  // Any manual edit means the box no longer holds the pristine sample.
  sampleLoaded = false;
  refreshInputState();
});
analyzeBtn.addEventListener('click', analyze);
sampleBtn.addEventListener('click', loadSample);
clearBtn.addEventListener('click', clearAll);
copyBtn.addEventListener('click', copySummary);

refreshInputState();
