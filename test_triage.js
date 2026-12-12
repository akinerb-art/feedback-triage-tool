'use strict';

/**
 * tests/test_triage.js — Node tests for the deterministic guardrails.
 *
 * Run: node tests/test_triage.js
 *
 * These test the exact module the serverless function ships
 * (lib/triage.js) plus the honesty of the sample-data fallback.
 * No API key, no network.
 */

const assert = require('node:assert');
const {
  sanitizeComments,
  countThemeComments,
  verifyQuote,
  buildThemes,
} = require('../lib/triage');
const { SAMPLE_COMMENTS, SAMPLE_RESULTS } = require('../sample-data');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  [PASS] ' + name);
}

console.log('lib/triage.js — deterministic guardrails');

/* Dedupe normalization: "Great app" vs "great app " is one comment. */
test('dedupe is case/whitespace-insensitive, keeps first original', () => {
  const r = sanitizeComments('Great app\ngreat app \nGREAT APP\nOther');
  assert.deepStrictEqual(r.comments, ['Great app', 'Other']);
  assert.strictEqual(r.totalUnique, 2);
  assert.strictEqual(r.truncated, false);
});

test('blank lines stripped, short comments kept', () => {
  const r = sanitizeComments('\nLove it\n   \nBroken\n');
  assert.deepStrictEqual(r.comments, ['Love it', 'Broken']);
});

test('empty input -> no comments', () => {
  const r = sanitizeComments('  \n\n');
  assert.deepStrictEqual(r.comments, []);
  assert.strictEqual(r.totalUnique, 0);
});

/* Truncation at 200 with flag. */
test('250 comments truncate to first 200 with flag', () => {
  const lines = Array.from({ length: 250 }, (_, i) => 'comment ' + i);
  const r = sanitizeComments(lines.join('\n'));
  assert.strictEqual(r.comments.length, 200);
  assert.strictEqual(r.totalUnique, 250);
  assert.strictEqual(r.truncated, true);
  assert.strictEqual(r.comments[0], 'comment 0');
  assert.strictEqual(r.comments[199], 'comment 199');
});

test('exactly 200 comments is not truncated', () => {
  const lines = Array.from({ length: 200 }, (_, i) => 'comment ' + i);
  const r = sanitizeComments(lines.join('\n'));
  assert.strictEqual(r.comments.length, 200);
  assert.strictEqual(r.truncated, false);
});

/* Count computation from IDs (never from model arithmetic). */
test('counts come from unique, in-range IDs only', () => {
  assert.strictEqual(countThemeComments([0, 1, 1, 2], 10), 3);
  assert.strictEqual(countThemeComments([0, 99, -1, 'x', 2.5], 10), 1);
  assert.strictEqual(countThemeComments(null, 10), 0);
  assert.strictEqual(countThemeComments([], 10), 0);
});

/* Quote substring verification + fallback. */
test('exact substring quote verifies', () => {
  const comments = ['The dashboard takes 10 seconds to load.'];
  const r = verifyQuote(comments, 0, 'takes 10 seconds');
  assert.strictEqual(r.verified, true);
  assert.strictEqual(r.quote, 'takes 10 seconds');
});

test('paraphrased quote falls back to the full verbatim comment', () => {
  const comments = ['The dashboard takes 10 seconds to load.'];
  const r = verifyQuote(comments, 0, 'takes ten seconds');
  assert.strictEqual(r.verified, false);
  assert.strictEqual(r.quote, comments[0]);
});

test('invented quote falls back; bad representative id rejected', () => {
  const comments = ['Pricing is steep.'];
  assert.strictEqual(verifyQuote(comments, 0, 'Best product ever!').quote, comments[0]);
  assert.strictEqual(verifyQuote(comments, 42, 'Pricing').quote, null);
});

/* buildThemes end-to-end on a fake model response. */
test('buildThemes counts, verifies, sorts, and caps at 5', () => {
  const comments = [
    'Slow dashboard loads',
    'Pricing is steep',
    'Dashboard lag again',
    'Too expensive per seat',
    'Slow search too',
  ];
  const raw = [
    { label: 'Pricing', comment_ids: [1, 3], representative_comment_id: 1, verbatim_quote: 'Pricing is steep' },
    { label: 'Performance', comment_ids: [0, 2, 4, 4], representative_comment_id: 0, verbatim_quote: 'Slow dashboard' },
    { label: 'Empty theme', comment_ids: [], representative_comment_id: 0, verbatim_quote: 'x' },
    { label: 'Hallucinated quote', comment_ids: [2], representative_comment_id: 2, verbatim_quote: 'words never said' },
  ];
  const { themes, verification } = buildThemes(raw, comments);
  assert.strictEqual(themes[0].label, 'Performance');
  assert.strictEqual(themes[0].count, 3); // duplicate ID counted once
  assert.strictEqual(themes.length, 3); // empty theme dropped
  const hallucinated = themes.find((t) => t.label === 'Hallucinated quote');
  assert.strictEqual(hallucinated.quote, 'Dashboard lag again'); // verbatim fallback
  assert.strictEqual(verification.firstPassVerified, 2);
  assert.strictEqual(verification.fallbackUsed, 1);
});

console.log('sample-data.js — fallback honesty');

/* The pre-computed sample results must match the sample tags exactly,
   and every fallback quote must be a real sample comment. */
test('sample counts match tags; quotes are verbatim', () => {
  assert.strictEqual(SAMPLE_COMMENTS.length, 50);
  const tagCounts = {};
  for (const c of SAMPLE_COMMENTS) {
    for (const t of c.themes) tagCounts[t] = (tagCounts[t] || 0) + 1;
  }
  const expected = {
    'Performance & speed': tagCounts.performance,
    Pricing: tagCounts.pricing,
    'Onboarding & ease of use': tagCounts.onboarding,
    Integrations: tagCounts.integrations,
    'Mobile app': tagCounts.mobile,
  };
  for (const theme of SAMPLE_RESULTS.themes) {
    assert.strictEqual(
      theme.count,
      expected[theme.label],
      theme.label + ' count mismatch'
    );
    assert.ok(
      SAMPLE_COMMENTS.some((c) => c.text.includes(theme.quote)),
      theme.label + ' quote is not verbatim'
    );
  }
});

console.log('\nAll ' + passed + ' tests passed.');
