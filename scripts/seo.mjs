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
const services = [
  "Air Ticket Booking", "Domestic Flights", "International Flights",
  "Reservation Assistance", "Travel Consultation", "Group Travel",
  "Family Travel", "Ticket Changes & Support",
];
const faqs = [
  ["Where is Mustaqim Air Services located?", "Mustaqim Air Services is based in Timergara, Lower Dir, Khyber Pakhtunkhwa, Pakistan. You can contact Faisal directly by phone or WhatsApp on +92 304 9276918."],
  ["What travel services does Mustaqim Air Services offer?", "Air ticket booking, domestic and international flights, reservation assistance, travel consultation, group and family travel, and ticket changes and support subject to your airline\u2019s rules."],
  ["Which destinations can I ask about?", "Popular destinations include Dubai, Jeddah, Riyadh and Doha internationally, and Islamabad and Karachi within Pakistan. Share your destination and dates and we will help you explore flight options."],
  ["How do I book an air ticket from Timergara?", "Send a travel inquiry on this website or message Faisal on WhatsApp with your destination, travel dates and passenger details. We will help you understand suitable options before you confirm."],
];
const json = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TravelAgency",
      "@id": origin ? `${origin}/#agency` : undefined,
      name: "Mustaqim Air Services",
      alternateName: "\u0645\u0633\u062a\u0642\u06cc\u0645 \u0627\u06cc\u0626\u0631 \u0633\u0631\u0648\u0633\u0632",
      telephone: "+923049276918",
      description:
        "Travel agency in Timergara, Lower Dir for air ticket booking — domestic and international flights, reservation assistance, group and family travel.",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Timergara",
        addressRegion: "Khyber Pakhtunkhwa",
        addressCountry: "PK",
      },
      areaServed: [
        { "@type": "City", name: "Timergara" },
        { "@type": "AdministrativeArea", name: "Lower Dir" },
        { "@type": "AdministrativeArea", name: "Khyber Pakhtunkhwa" },
      ],
      contactPoint: {
        "@type": "ContactPoint",
        name: "Faisal",
        telephone: "+923049276918",
        contactType: "customer service",
        availableLanguage: ["en", "ur"],
      },
      makesOffer: services.map((name) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name, provider: { "@type": "TravelAgency", name: "Mustaqim Air Services" } },
      })),
      ...(origin
        ? { url: `${origin}/`, logo: `${origin}/assets/original-branding.png`, image: `${origin}/assets/hero-1600.webp`, hasMap: "https://www.google.com/maps/search/?api=1&query=Timergara%2C%20Lower%20Dir%2C%20Pakistan" }
        : {}),
    },
    ...(origin ? [
      { "@type": "WebSite", "@id": `${origin}/#website`, url: `${origin}/`, name: "Mustaqim Air Services", inLanguage: ["en-PK", "ur-PK"], publisher: { "@id": `${origin}/#agency` } },
      { "@type": "WebPage", "@id": `${origin}/#webpage`, url: `${origin}/`, name: "Mustaqim Air Services Timergara | Air Tickets & Travel Agency in Lower Dir", isPartOf: { "@id": `${origin}/#website` }, about: { "@id": `${origin}/#agency` }, inLanguage: ["en-PK", "ur-PK"] },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: "Services", item: `${origin}/#services` },
        { "@type": "ListItem", position: 3, name: "FAQ", item: `${origin}/#faq` },
      ]},
    ] : []),
    {
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({
        "@type": "Question", name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};
const metadata = [
  `<meta name="robots" content="${origin ? "index,follow" : "noindex,nofollow"}" />`,
  ...(origin
    ? [
        `<link rel="canonical" href="${origin}/" />`,
        `<link rel="alternate" hreflang="en-PK" href="${origin}/" />`,
        `<link rel="alternate" hreflang="ur-PK" href="${origin}/" />`,
        `<link rel="alternate" hreflang="x-default" href="${origin}/" />`,
        `<meta property="og:url" content="${origin}/" />`,
        `<meta property="og:image" content="${origin}/assets/hero-1600.webp" />`,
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
      "<title>Mustaqim Air Services Timergara | Air Tickets &amp; Travel Agency in Lower Dir</title>",
      "<title>Tour Packages | Mustaqim Air Services Timergara</title>",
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
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${origin ? [["/", "1.0"], ["/packages", "0.8"], ["/privacy.html", "0.3"], ["/terms.html", "0.3"]].map(([path, pr]) => `\n  <url><loc>${origin}${path}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod><changefreq>monthly</changefreq><priority>${pr}</priority></url>`).join("") : "\n  <!-- Set VITE_SITE_URL to the final HTTPS origin and rebuild before launch. -->\n"}</urlset>\n`,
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
