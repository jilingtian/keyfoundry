// Outbound links shown in Settings. These are the only URLs the app can open:
// everything else is local, offline and zero-tracker.
//
// Update the values below before publishing a build. They are plain
// constants (not env vars) so a release build ships with the real endpoints.

export const APP_LINKS = {
  /** GitHub issue tracker for bug reports. */
  issues: "https://github.com/jilingtian/keyfoundry/issues",
  /** Bare email address, without the mailto: scheme. */
  email: "support@jilingtian.cn",
  /**
   * External donation platforms. Empty means "not set up yet" - the donate
   * view then only offers the email option. Fill in whichever platform(s)
   * you actually use; the view renders a link for each non-empty entry.
   */
  koFi: "https://ko-fi.com/jilingtian",
  afdian: "https://ifdian.net/a/jilingtian",
} as const;

/** Subject line used when opening the user's mail client. */
export const FEEDBACK_EMAIL_SUBJECT = "KeyFoundry 反馈";

/** mailto: URL for the feedback address, with a product-prefixed subject. */
export function feedbackMailto(): string {
  return `mailto:${APP_LINKS.email}?subject=${encodeURIComponent(FEEDBACK_EMAIL_SUBJECT)}`;
}
