/**
 * Browsers built into social apps. Google refuses OAuth there
 * (403 disallowed_useragent), so the sign-in screen hides that button.
 */
const IN_APP = /musical_ly|trill_|ultralite|BytedanceWebview|Instagram|FBAN|FBAV|FB_IAB|Snapchat|Pinterest\/|\bLine\//i;

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP.test(userAgent);
}
