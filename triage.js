'use strict';

/**
 * triage.js — the deterministic guardrail layer.
 *
 * Design rule for this whole product: the LLM does the semantic work
 * (grouping comments into themes), and plain code does everything that
 * must be exact — deduplication, the 200-comment cap, counting, and
 * quote verification. The model is never trusted to count and never
 * trusted to quote. Every number and every quote that reaches the UI
 * has passed through the functions in this file.
 *
 * This module is shared by the Vercel serverless function
 * (api/analyze.js) and the Node test suite (tests/test_triage.js),
 * so the logic that ships is the logic that is tested.
 */

const MAX_COMMENTS = 200;
const MAX_THEMES = 5;

/**
 * Turn raw pasted text (or an array of lines) into a clean comment list.
 *
 * Rules (CEO decisions, Wave 1):
 *  - One comment per line.
 *  - Blank / whitespace-only lines are stripped.
 *  - Exact duplicates are removed using a normalized key
 *    (trimmed + lowercased), so "Great app" and "great app " are the
 *    same comment. The first occurrence's original wording is kept.
 *  - Short comments ("Love it", "Broken") are kept — they are signal.
 *  - At most MAX_COMMENTS are processed. Extra comments are truncated,
 *    never blocked, and the caller is told so it can warn the user.
 *
 * Returns { comments, totalUnique, truncated } where `comments` is the
 * processed list (<= 200) and `totalUnique` is how many unique comments
 * were submitted before truncation.
 */
function sanitizeComments(input) {
  const lines = Array.isArray(input) ? input : String(input == null ? '' : input).split(/\r\n|\r|\n/);

  const seen = new Set();
  const unique = [];

  for (const rawLine of lines) {
    const line = String(rawLine).trim();
    if (line === '') continue; // strip blank lines

    const key = line.toLowerCase(); // normalized duplicate key
    if (seen.has(key)) continue;
    seen.add(key);

    unique.push(line); // keep the original wording, trimmed
  }

  return {
    comments: unique.slice(0, MAX_COMMENTS),
    totalUnique: unique.length,
    truncated: unique.length > MAX_COMMENTS,
  };
}

/**
 * Count how many comments belong to a theme.
 *
 * The model returns comment IDs, not counts. Counting IDs in code is
 * exact; asking a language model "how many?" is not. IDs are deduped
 * and range-checked so a malformed model response cannot inflate a
 * count or crash the request.
 */
function countThemeComments(commentIds, totalComments) {
  if (!Array.isArray(commentIds)) return 0;
  const valid = new Set();
  for (const id of commentIds) {
    if (Number.isInteger(id) && id >= 0 && id < totalComments) {
      valid.add(id);
    }
  }
  return valid.size;
}

/**
 * Verify a quote, or replace it with one that is guaranteed real.
 *
 * The product's core promise: no invented quotes, ever. A quote is
 * only shown if it is an exact substring of the representative
 * comment. If the model paraphrased, altered punctuation, or made
 * the quote up, we fall back to the full representative comment,
 * verbatim. The fallback is always a real customer quote because it
 * IS the comment.
 *
 * Returns { quote, verified } — `verified` is true when the model's
 * quote passed the substring check on the first try (this feeds the
 * quote-verification pass-rate metric).
 */
function verifyQuote(comments, representativeId, candidateQuote) {
  const source =
    Number.isInteger(representativeId) &&
    representativeId >= 0 &&
    representativeId < comments.length
      ? comments[representativeId]
      : null;

  if (source === null) {
    // Model pointed at a comment that does not exist. Nothing safe to
    // show for this theme; caller drops it.
    return { quote: null, verified: false };
  }

  if (
    typeof candidateQuote === 'string' &&
    candidateQuote.trim() !== '' &&
    source.includes(candidateQuote)
  ) {
    return { quote: candidateQuote, verified: true };
  }

  // Fallback: the whole comment, exactly as the customer wrote it.
  return { quote: source, verified: false };
}

/**
 * Turn the model's raw theme list into safe, display-ready themes.
 *
 * For each theme: validate the label, compute the count from IDs in
 * code, verify (or replace) the quote, and drop anything malformed.
 * Themes are sorted by count, highest first, and capped at 5.
 *
 * Returns { themes, verification } where verification tallies how
 * many quotes passed on the first try vs. needed the fallback.
 */
function buildThemes(rawThemes, comments) {
  const themes = [];
  let firstPassVerified = 0;
  let fallbackUsed = 0;

  if (!Array.isArray(rawThemes)) {
    return { themes, verification: { firstPassVerified, fallbackUsed } };
  }

  for (const raw of rawThemes) {
    if (!raw || typeof raw.label !== 'string' || raw.label.trim() === '') continue;

    const count = countThemeComments(raw.comment_ids, comments.length);
    if (count === 0) continue; // a theme with no comments is not a theme

    const { quote, verified } = verifyQuote(
      comments,
      raw.representative_comment_id,
      raw.verbatim_quote
    );
    if (quote === null) continue;

    if (verified) firstPassVerified += 1;
    else fallbackUsed += 1;

    themes.push({ label: raw.label.trim(), count, quote });
  }

  themes.sort((a, b) => b.count - a.count);

  return {
    themes: themes.slice(0, MAX_THEMES),
    verification: { firstPassVerified, fallbackUsed },
  };
}

module.exports = {
  MAX_COMMENTS,
  MAX_THEMES,
  sanitizeComments,
  countThemeComments,
  verifyQuote,
  buildThemes,
};
