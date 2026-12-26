import { readFile, access, readdir } from "node:fs/promises";
const info = JSON.parse(await readFile("dist/build-info.json", "utf8"));
const origin = "https://mustaqim-air-services.web.app";
if (info.siteUrl !== origin || !info.indexing)
  throw new Error("Production origin must remain " + origin);
const html = await readFile("dist/index.html", "utf8"),
  app = await readFile("dist/app.html", "utf8"),
  firebase = JSON.parse(await readFile("firebase.json", "utf8")),
  alias = JSON.parse(await readFile(".firebaserc", "utf8"));
for (const expected of [
  `rel="canonical" href="${origin}/"`,
  "application/ld+json",
  'id="hero-title"',
  'name="robots" content="index,follow"',
])
  if (!html.includes(expected))
    throw new Error("Missing release metadata: " + expected);
if (
  !app.includes("noindex,nofollow,noarchive") ||
  !app.includes('<div id="root"></div>')
)
  throw new Error("Private app shell must be empty and noindex");
for (const file of [
  "robots.txt",
  "sitemap.xml",
  "favicon.svg",
  "photo-credits.html",
  "privacy.html",
  "terms.html",
  "packages.html",
  "fonts/DejaVuSans.ttf",
  "assets/original-branding.png",
  "google4605d5ea99c5bee8.html",
])
  await access("dist/" + file);
if (
  (await readFile("dist/google4605d5ea99c5bee8.html", "utf8")).trim() !==
  "google-site-verification: google4605d5ea99c5bee8.html"
)
  throw new Error("Verification file changed");
if (
  firebase.hosting.site !== "mustaqim-air-services" ||
  firebase.hosting.public !== "dist" ||
  alias.projects.default !== "mustaqim-air-services"
)
  throw new Error("Firebase identity/configuration changed");
for (const route of ["/portal", "/portal/**", "/auth", "/auth/**"])
  if (
    !firebase.hosting.rewrites.some(
      (r) => r.source === route && r.destination === "/app.html",
    )
  )
    throw new Error("Missing private route rewrite: " + route);
for (const name of await readdir("dist/assets"))
  if (name.endsWith(".js")) {
    const source = await readFile("dist/assets/" + name, "utf8");
    if (
      /LOCAL QA ONLY|\/__qa\/|example\.test|SUPABASE_SERVICE_ROLE_KEY|sb_secret_[A-Za-z0-9_-]{20,}/.test(
        source,
      )
    )
      throw new Error(
        "Test transport or server secret identifier in production bundle",
      );
    for (const match of source.matchAll(
      /eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g,
    )) {
      try {
        if (
          JSON.parse(Buffer.from(match[1], "base64url")).role === "service_role"
        )
          throw new Error("Service-role JWT in bundle");
      } catch (e) {
        if (e.message === "Service-role JWT in bundle") throw e;
      }
    }
  }
const robots = await readFile("dist/robots.txt", "utf8");
if (
  !robots.includes("Disallow: /portal") ||
  !robots.includes("Disallow: /auth")
)
  throw new Error("Private indexing rules missing");
if (process.argv.includes("--deployment") && !info.backendConfigured)
  throw new Error(
    "Backend public settings are missing. Configure .env.local, rebuild and complete live acceptance before deployment.",
  );
console.log(
  "Release compatibility passes for existing Firebase site. Backend configured: " +
    info.backendConfigured +
    ". Live acceptance is a separate required step.",
);
