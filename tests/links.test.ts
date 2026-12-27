import { describe, expect, it } from "vitest";
import { APP_LINKS, FEEDBACK_EMAIL_SUBJECT, feedbackMailto } from "@/lib/links";

describe("outbound links", () => {
  it("points the issue tracker at the project repository", () => {
    expect(APP_LINKS.issues).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues$/);
  });

  it("uses a bare email address without a mailto scheme", () => {
    expect(APP_LINKS.email).not.toMatch(/^mailto:/);
    expect(APP_LINKS.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  });

  it("prefixes the feedback subject with the product name", () => {
    expect(FEEDBACK_EMAIL_SUBJECT.startsWith("KeyFoundry")).toBe(true);
  });

  it("builds a mailto URL carrying the subject", () => {
    const url = feedbackMailto();
    expect(url.startsWith(`mailto:${APP_LINKS.email}?subject=`)).toBe(true);
    expect(decodeURIComponent(url)).toContain(FEEDBACK_EMAIL_SUBJECT);
  });

  it("leaves donation platforms empty until they are configured", () => {
    // An empty platform must not become a dead button in the donate view.
    for (const url of [APP_LINKS.afdian, APP_LINKS.buyMeACoffee]) {
      expect(url === "" || /^https:\/\//.test(url)).toBe(true);
    }
  });
});
