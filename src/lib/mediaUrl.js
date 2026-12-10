/** Resolve uploads from this API while allowing an absolute CDN/R2 URL later. */
export function resolveMediaUrl(value, apiBaseUrl = "") {
  if (!value || typeof value !== "string") return "";
  try {
    return new URL(value).toString();
  } catch {
    const origin = String(apiBaseUrl).replace(/\/api\/?$/, "").replace(/\/$/, "");
    const path = value.startsWith("/") ? value : `/${value}`;
    return `${origin}${path}`;
  }
}
