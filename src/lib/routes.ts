// Kept free of imports so the middleware (edge runtime) can use it.

/** Pages anyone can open without signing in. */
export const PUBLIC_PATHS = ["/about", "/contact", "/privacy", "/robots.txt", "/sitemap.xml", "/llms.txt", "/index.md"];

/** Top-level sections of the signed-in portal. Anything else is a real 404, not a login redirect. */
const PORTAL_SECTIONS = ["customers", "expenses", "inventory", "orders", "payments", "reports", "services", "settings", "staff", "receipt"];

export function isPortalPath(pathname: string): boolean {
  if (pathname === "/") return true;
  const first = pathname.split("/")[1];
  return PORTAL_SECTIONS.includes(first);
}

/** True when the client prefers Markdown over HTML (e.g. an AI agent sending Accept: text/markdown). */
export function wantsMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const types = accept.split(",").map((t) => t.split(";")[0].trim().toLowerCase());
  const md = types.indexOf("text/markdown");
  const html = types.indexOf("text/html");
  return md !== -1 && (html === -1 || md < html);
}
