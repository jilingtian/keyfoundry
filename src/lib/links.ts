// Outbound links shown in Settings. These are the only URLs the app can open:
// everything else is local, offline and zero-tracker.
//
// Update the three values below before publishing a build. They are plain
// constants (not env vars) so a release build ships with the real endpoints.

export const APP_LINKS = {
  /** GitHub issue tracker for bug reports. */
  issues: "https://github.com/your-org/typing-tutor/issues",
  /** Email fallback for users without a GitHub account. */
  email: "mailto:you@example.com",
  /** Donation page. */
  donate: "https://example.com/donate",
} as const;
