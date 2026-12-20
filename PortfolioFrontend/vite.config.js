import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Share-preview and search-engine files.
 *
 * Set VITE_SITE_URL (for example https://sharadaprasad.dev) before `npm run build` and this plugin:
 *   - turns og:image into an absolute URL (LinkedIn and WhatsApp ignore relative image URLs),
 *   - adds twitter:image (og:url / canonical are left out: one index.html serves both / and /notes),
 *   - writes robots.txt and sitemap.xml (home page + /notes) into dist/.
 * Without VITE_SITE_URL the build still works; only robots.txt is written.
 */
function siteMeta(siteUrl) {
  const base = (siteUrl || "").replace(/\/+$/, "");
  return {
    name: "site-meta",
    transformIndexHtml(html) {
      if (!base) return html;
      return html
        .replace('<meta property="og:image" content="/profilePhoto.jpg" />',
          `<meta property="og:image" content="${base}/profilePhoto.jpg" />\n    <meta name="twitter:image" content="${base}/profilePhoto.jpg" />`);
    },
    generateBundle() {
      const robots = ["User-agent: *", "Allow: /", base ? `Sitemap: ${base}/sitemap.xml` : ""].filter(Boolean).join("\n");
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `${robots}\n` });
      if (!base) return;
      const today = new Date().toISOString().slice(0, 10);
      const urls = ["/", "/notes"]
        .map((path) => `  <url><loc>${base}${path}</loc><lastmod>${today}</lastmod></url>`)
        .join("\n");
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), siteMeta(env.VITE_SITE_URL)],
  };
});
