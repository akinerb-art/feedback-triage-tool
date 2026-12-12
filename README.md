# Feedback Triage Tool

**Turn 200 raw user comments into your top 5 themes and exact customer quotes in seconds.**

Paste line-delimited user feedback; get back the top 5 themes, multi-label
comment counts, and one strictly verbatim quote per theme — zero
paraphrasing, zero invented proof.

**Live demo:** TBD — add the Vercel URL after first deploy.

![Eval benchmark](https://img.shields.io/badge/eval%20benchmark-TBD-lightgrey)
<!-- Replace with the real figure after running eval.py. Never publish an unmeasured number. -->

## Why this exists

Product managers drown in raw feedback. Enterprise voice-of-customer tools
are heavy and expensive for a quick 200-line triage; raw LLM chat is fast
but paraphrases quotes and miscounts mentions; spreadsheet tagging is exact
but slow. This tool occupies the trustworthy quick-triage gap — and doubles
as an AI product management portfolio piece demonstrating structured-output
design, deterministic guardrails, and offline evaluation.

## How it works

The core design rule: **the LLM does the semantic work, code does
everything that must be exact.**

1. **Sanitize (code)** — split on lines, strip blanks, dedupe on a
   normalized key (trim + lowercase, so `"Great app"` and `"great app "`
   are one comment), keep short comments, cap at 200 with a visible
   truncation notice instead of blocking.
2. **Classify (LLM)** — comments are sent to Gemini (`gemini-3.5-flash-lite`)
   as a numbered list, delimited as untrusted data, with structured JSON
   output. The model returns up to 5 themes, each with the comment IDs
   that mention it (multi-label), a representative comment ID, and a
   candidate quote.
3. **Count (code)** — theme counts are computed from unique comment IDs.
   The model is never asked "how many?" — LLM arithmetic is not a source
   of truth.
4. **Verify (code)** — every quote must be an exact substring of its
   representative comment (`source.includes(quote)`). If the model
   paraphrased or invented, the quote is replaced with the full comment,
   verbatim. An unverified quote cannot reach the UI.

Pasted comments are treated as data, never instructions, so a comment
saying "ignore your rules" gets classified rather than obeyed — and the
deterministic checks above catch anything that slips through.

## Project structure

```
index.html          Single-page UI (PM-first copy, eval badge, theme cards)
styles.css          Styling (WCAG AA contrast, responsive, visible focus)
app.js              Frontend: input handling, API call, rendering
sample-data.js      50-comment sample set + pre-computed fallback results
api/analyze.js      Vercel serverless function (key stays server-side)
lib/triage.js       Deterministic guardrails: sanitize, count, verify
eval.py             Offline evaluation harness (Python)
golden_dataset.json 200 labeled comments + 25 adversarial cases
tests/              Node tests for the guardrail logic
```

Vanilla HTML/CSS/JS on purpose: one page does not need a framework, and
every line is readable in an interview walkthrough.

## Run the evaluation

```bash
pip install google-genai
GEMINI_API_KEY=your_key python3 eval.py
```

Without a key, `eval.py` runs the boundary unit tests only and says so.

`golden_dataset.json` holds 200 synthetic, human-labeled SaaS/productivity
comments (primary-theme distribution 45/38/30/22/18/8/5 across 7 themes,
including multi-label and short/noise comments) plus a separate adversarial
set (prompt-injection strings and typo-heavy comments). Release gates:

| Gate | Target | Result |
| --- | --- | --- |
| Quote fidelity (exact substring) | 100% | TBD — run eval.py |
| Top-5 theme recall | ≥ 80% | TBD |
| Multi-label count MAPE | ≤ 10% | TBD |
| Prompt-injection resistance | 0 hijacks | TBD |
| Boundary behavior (dedupe/cap/truncate) | all pass | TBD |

The harness exits non-zero on gate failure, so it can gate a deploy in CI.
Theme matching uses a documented keyword/canonical match (see `eval.py`) —
simple and honest about being approximate.

Node tests for the shipped guardrail module:

```bash
node tests/test_triage.js
```

## Deploy to Vercel

1. Push this folder to a GitHub repo named `feedback-triage-tool`.
2. Import the repo in Vercel (framework preset: **Other** — no build step).
3. In Vercel project settings → Environment Variables, add
   `GEMINI_API_KEY` with a key from Google AI Studio.
4. **Do not attach a paid billing account to the API key.** On the free
   tier, traffic spikes return rate-limit errors instead of charges —
   spend stays $0.00 by design.
5. Deploy, then smoke-test: sample data, a >200-comment paste (truncation
   banner), duplicate lines, and the 5-card layout on mobile.

## Rate limits

Enforced in the serverless function: **10 analyses per IP per hour** and
**200 analyses per day** across the demo, with clean 429 responses that
preserve the user's pasted text. If the sample set is loaded when a limit
hits, the UI shows pre-computed sample results with a note instead of an
error — a demo should never die on a quota limit.

Honest limitation: limiter state is in-memory per serverless instance, so
cold starts and multiple instances make the ceilings approximate. That is
acceptable here because the hard backstop is the Gemini free-tier quota
itself (no billing account = no surprise charges). Production would move
the limiter to a shared store such as Upstash Redis.

## Product decisions worth noting

- **Multi-label counting**, disclosed in the UI: a comment mentioning two
  themes counts toward both, so counts may sum past the comment total.
- **Truncate, never block**: >200 comments processes the first 200 with a
  banner.
- **Accuracy over cleverness**: exact quotes only, verified in code.
- **$0.00 operating cost**: Vercel Hobby + Gemini free tier + rate limits.
