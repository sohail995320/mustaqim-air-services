import { readFile, writeFile, rm } from "node:fs/promises";
import { loadEnv } from "vite";
import { render } from "../.prerender/prerender.js";

const env = {
  ...loadEnv("production", process.cwd(), "VITE_"),
  ...process.env,
};
const raw = (env.VITE_SITE_URL || "").trim();
let origin = "";
if (raw) {
  const parsed = new URL(raw);
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    !["", "/"].includes(parsed.pathname) ||
    ["localhost", "example.com"].includes(parsed.hostname)
  ) {
    throw new Error(
      "VITE_SITE_URL must be your real HTTPS origin without a path, credentials, query or fragment.",
    );
  }
  origin = parsed.origin;
}
const json = {
  "@context": "https://schema.org",
  "@type": "TravelAgency",
  name: "Mustaqim Air Services",
  telephone: "+923049276918",
  description:
    "Travel and air ticketing assistance in Timergara, Lower Dir, Pakistan.",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Timergara, Lower Dir",
    addressRegion: "Khyber Pakhtunkhwa",
    addressCountry: "PK",
  },
  ...(origin
    ? { url: `${origin}/`, logo: `${origin}/assets/original-branding.png` }
    : {}),
};
const metadata = [
  `<meta name="robots" content="${origin ? "index,follow" : "noindex,nofollow"}" />`,
  ...(origin
    ? [
        `<link rel="canonical" href="${origin}/" />`,
        `<meta property="og:url" content="${origin}/" />`,
      ]
    : []),
  `<script type="application/ld+json">${JSON.stringify(json).replace(/</g, "\\u003c")}</script>`,
].join("\n    ");
let html = await readFile("dist/index.html", "utf8");
const shell = html;
await writeFile(
  "dist/app.html",
  shell.replace(
    "<!-- SITE_SEO -->",
    '<meta name="robots" content="noindex,nofollow,noarchive" />',
  ),
);
await writeFile(
  "dist/packages.html",
  shell
    .replace(
      "<!-- SITE_SEO -->",
      `<meta name="robots" content="index,follow" /><link rel="canonical" href="${origin}/packages" />`,
    )
    .replace(
      "<title>Mustaqim Air Services | Travel &amp; Air Ticketing in Timergara</title>",
      "<title>Tour Packages | Mustaqim Air Services</title>",
    ),
);
html = html
  .replace("<!-- SITE_SEO -->", metadata)
  .replace('<div id="root"></div>', `<div id="root">${render()}</div>`);
await writeFile("dist/index.html", html);
await writeFile(
  "dist/robots.txt",
  origin
    ? `User-agent: *\nAllow: /\nDisallow: /portal\nDisallow: /auth\nDisallow: /app.html\n\nSitemap: ${origin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n",
);
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${origin ? ["/", "/packages", "/privacy.html", "/terms.html"].map((path) => `\n  <url><loc>${origin}${path}</loc></url>`).join("") : "\n  <!-- Set VITE_SITE_URL to the final HTTPS origin and rebuild before launch. -->\n"}</urlset>\n`,
);
await writeFile(
  "dist/build-info.json",
  JSON.stringify(
    {
      builtAt: new Date().toISOString(),
      siteUrl: origin || null,
      indexing: !!origin,
      prerendered: true,
      backendConfigured:
        !!env.VITE_SUPABASE_URL && !!env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
    null,
    2,
  ),
);
await rm(".prerender", { recursive: true, force: true });
console.log(
  `Prerendered homepage and generated SEO files. ${origin ? `Indexing configured for ${origin}.` : "Local preview: set VITE_SITE_URL and rebuild before public launch."}`,
);
