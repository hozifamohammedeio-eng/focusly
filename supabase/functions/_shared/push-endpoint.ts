/**
 * The push services of Chrome (FCM), Firefox (Mozilla autopush), Safari (Apple) and Edge (WNS).
 * Keep in step with private.push_endpoint_supported in the database.
 */
const HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com"]);
const PARENT_DOMAINS = ["push.apple.com", "notify.windows.com"];
const LABELS = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+$/;

export function isSupportedPushEndpoint(endpoint: unknown): endpoint is string {
  // Printable ASCII only, so what is checked here is exactly what is requested later.
  if (typeof endpoint !== "string" || endpoint.length > 4096 || !/^https:\/\/[!-~]+$/.test(endpoint) || /[\\#]/.test(endpoint)) return false;

  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;

  // The text between "https://" and the first "/" must be the parsed hostname itself: no port, credentials or rewriting.
  const slash = endpoint.indexOf("/", 8);
  if (slash === -1 || slash === endpoint.length - 1 || endpoint.slice(8, slash) !== url.hostname) return false;

  if (HOSTS.has(url.hostname)) return true;
  return PARENT_DOMAINS.some((domain) => url.hostname.endsWith(`.${domain}`) && LABELS.test(url.hostname.slice(0, -domain.length)));
}
