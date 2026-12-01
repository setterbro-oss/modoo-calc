import { calculators, calculatorPath } from "../data/calculators.js";
import { STATIC_PAGES } from "../data/site.js";

// A sitemap needs absolute URLs, so it lists pages only when SITE_URL is configured.
export function GET({ site }) {
  const paths = ["/", ...calculators.map((item) => calculatorPath(item.slug)), ...STATIC_PAGES.map((page) => page.path)];
  const urls = site ? paths.map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`).join("\n") : "";
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
