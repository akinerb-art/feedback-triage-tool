'use strict';

/**
 * sample-data.js — one-click demo data.
 *
 * 50 realistic SaaS/productivity comments across 5 themes, so a hiring
 * manager can test the tool in seconds without preparing data. Each
 * comment carries its theme tags here in the source; the tags are only
 * used to keep the pre-computed fallback results below honest (the
 * test suite verifies the counts and quotes against these tags).
 *
 * SAMPLE_RESULTS is the offline fallback: if the live API is
 * rate-limited while someone clicks "Load Sample Feedback", the UI
 * shows these pre-computed results with a note instead of an error.
 * A demo should never die on a quota limit.
 */

const SAMPLE_COMMENTS = [
  // Performance & speed (14 primary)
  { text: 'The dashboard takes almost 10 seconds to load every morning.', themes: ['performance'] },
  { text: 'Search results lag badly once our workspace passed a few thousand tasks.', themes: ['performance'] },
  { text: 'Page loads feel twice as slow since the last update.', themes: ['performance'] },
  { text: 'Exporting a report froze my browser tab completely.', themes: ['performance'] },
  { text: 'The app is snappy on my laptop but crawls on my older desktop.', themes: ['performance'] },
  { text: 'Loading spinners everywhere, especially on the calendar view.', themes: ['performance'] },
  { text: 'It timed out three times while I was uploading attachments.', themes: ['performance'] },
  { text: 'Scrolling through long project lists stutters and jumps.', themes: ['performance'] },
  { text: 'Notifications arrive minutes late, sometimes not at all.', themes: ['performance'] },
  { text: 'The board view renders slowly when we have more than 200 cards.', themes: ['performance'] },
  { text: 'Everything feels heavy, like the page is fighting my computer.', themes: ['performance'] },
  { text: 'Autosave lags behind my typing and I lose sentences.', themes: ['performance'] },
  { text: 'Reports that used to take seconds now take over a minute.', themes: ['performance'] },
  { text: 'The mobile app is slow and the desktop is not much better lately.', themes: ['performance', 'mobile'] },

  // Pricing (11 primary)
  { text: 'The per-seat pricing makes it expensive to add occasional collaborators.', themes: ['pricing'] },
  { text: 'We love the tool but the price jump at renewal was steep.', themes: ['pricing'] },
  { text: 'Basic features like guest access should not require the top tier.', themes: ['pricing'] },
  { text: 'Pricing page is confusing, I cannot tell what each plan includes.', themes: ['pricing'] },
  { text: 'Charging per user punishes growing teams.', themes: ['pricing'] },
  { text: 'The free plan limits hit us after just two weeks.', themes: ['pricing'] },
  { text: 'Annual billing discount is nice but monthly is overpriced.', themes: ['pricing'] },
  { text: 'We had to cut seats because finance pushed back on cost.', themes: ['pricing'] },
  { text: 'Competitors offer the same features for half the price.', themes: ['pricing'] },
  { text: 'Hidden fees for extra storage were a nasty surprise.', themes: ['pricing'] },
  { text: 'Great product, hard to justify the cost for a small team.', themes: ['pricing'] },

  // Onboarding & ease of use (10 primary)
  { text: 'New hires need a full day of training before they can use this.', themes: ['onboarding'] },
  { text: 'The setup wizard asked questions I did not understand.', themes: ['onboarding'] },
  { text: 'I could not figure out how to invite my team during signup.', themes: ['onboarding'] },
  { text: 'Too many menus, simple tasks take five clicks.', themes: ['onboarding'] },
  { text: 'The getting started checklist disappeared before I finished it.', themes: ['onboarding'] },
  { text: 'Documentation assumes you already know the jargon.', themes: ['onboarding'] },
  { text: 'Importing our old spreadsheets was painful and error prone.', themes: ['onboarding'] },
  { text: 'First week felt overwhelming, there is no guided tour.', themes: ['onboarding'] },
  { text: 'Permissions settings are buried and confusing for new admins.', themes: ['onboarding'] },
  { text: 'Onboarding emails stopped after day two, I felt abandoned.', themes: ['onboarding'] },

  // Integrations (8 primary)
  { text: 'No native Slack integration is a dealbreaker for our team.', themes: ['integrations'] },
  { text: 'The Google Calendar sync duplicates events constantly.', themes: ['integrations'] },
  { text: 'Zapier connection breaks every few weeks without warning.', themes: ['integrations'] },
  { text: 'We need a proper API to connect our internal tools.', themes: ['integrations'] },
  { text: 'Import from Asana lost all our comments and attachments.', themes: ['integrations'] },
  { text: 'SSO with Okta took support three days to configure.', themes: ['integrations', 'onboarding'] },
  { text: 'The Salesforce integration only syncs one direction.', themes: ['integrations'] },
  { text: 'Webhooks would let us automate half our workflow.', themes: ['integrations'] },

  // Mobile app (7 primary)
  { text: 'The iOS app crashes when I open large attachments.', themes: ['mobile'] },
  { text: 'Android version is missing half the desktop features.', themes: ['mobile'] },
  { text: 'Push notifications on mobile are unreliable.', themes: ['mobile'] },
  { text: 'Offline mode on the phone does not actually save my edits.', themes: ['mobile'] },
  { text: 'The mobile layout cuts off buttons on smaller screens.', themes: ['mobile'] },
  { text: 'Biometric login on the app fails every other time.', themes: ['mobile'] },
  { text: 'Mobile search cannot find tasks that desktop finds instantly.', themes: ['mobile', 'performance'] },
];

/**
 * Pre-computed results for the sample set, used only as an offline
 * fallback. Counts include multi-label comments (a comment tagged
 * with two themes counts toward both), so they sum to more than 50 —
 * exactly what the live tool would report. The test suite verifies
 * these counts and quotes against SAMPLE_COMMENTS above.
 */
const SAMPLE_RESULTS = {
  themes: [
    {
      label: 'Performance & speed',
      count: 15,
      quote: 'The dashboard takes almost 10 seconds to load every morning.',
    },
    {
      label: 'Pricing',
      count: 11,
      quote: 'The per-seat pricing makes it expensive to add occasional collaborators.',
    },
    {
      label: 'Onboarding & ease of use',
      count: 11,
      quote: 'New hires need a full day of training before they can use this.',
    },
    {
      label: 'Integrations',
      count: 8,
      quote: 'No native Slack integration is a dealbreaker for our team.',
    },
    {
      label: 'Mobile app',
      count: 8,
      quote: 'The iOS app crashes when I open large attachments.',
    },
  ],
  meta: {
    processedCount: 50,
    totalUnique: 50,
    truncated: false,
    offlineFallback: true,
  },
};

// Browser: expose as globals. Node (tests): export as a module.
if (typeof window !== 'undefined') {
  window.SAMPLE_COMMENTS = SAMPLE_COMMENTS;
  window.SAMPLE_RESULTS = SAMPLE_RESULTS;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SAMPLE_COMMENTS, SAMPLE_RESULTS };
}
