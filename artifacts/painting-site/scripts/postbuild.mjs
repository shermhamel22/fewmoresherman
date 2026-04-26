// Post-build SEO step:
//   1. Generates a sitemap.xml listing every static and dynamic route.
//   2. Prerenders per-route HTML files (copies of index.html) with route-specific
//      <title>, <meta description>, canonical, OG tags, and JSON-LD baked in,
//      so search engines and social crawlers see fully populated metadata
//      without needing to execute JavaScript.

import { mkdir, readFile, writeFile, copyFile, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist/public");

const SITE_URL = (process.env.VITE_SITE_URL || "https://elitepaintingsolutions.com").replace(/\/$/, "");
const SITE_NAME = "Elite Painting Solutions";
const DEFAULT_DESCRIPTION =
  "Elite Painting Solutions delivers flawless interior, exterior, cabinet, and commercial painting. Fully licensed and insured with 30+ years of experience. Get a free same-day quote.";
const OG_IMAGE = `${SITE_URL}/opengraph.jpg`;

const services = [
  { slug: "interior-painting", title: "Interior Painting", description: "Professional interior painting — walls, ceilings, trim, and accent features. Premium finishes, meticulous prep, free quotes." },
  { slug: "exterior-painting", title: "Exterior Painting", description: "Long-lasting exterior painting — siding, trim, doors, fences, and decks. Weather-resistant finishes, full surface prep included." },
  { slug: "cabinet-refinishing", title: "Cabinet Refinishing", description: "Factory-grade cabinet refinishing at a fraction of replacement cost. Spray-applied enamel, typically completed in 4–6 days." },
  { slug: "commercial-painting", title: "Commercial Painting", description: "Commercial painting for offices, retail, and multi-unit properties. Night and weekend scheduling, licensed and insured." },
  { slug: "pressure-washing", title: "Pressure Washing", description: "Safe, thorough pressure washing for houses, decks, driveways, and fences. Professional equipment, paired with painting or standalone." },
];

const areas = [
  "Cedarville","Brookhaven","Maplewood","Pinegrove","Stoneridge",
  "Oakhurst","Riverbend","Ashford","Glenmont","Westfield",
  "Northpoint","Southlake","Easton","Westbrook","Fairview",
  "Lakewood","Highland","Greenwood","Crestview",
];

const blogPosts = [
  { slug: "how-to-choose-paint-color", title: "How to Choose the Perfect Paint Color for Your Home", excerpt: "Picking a paint color can feel overwhelming. Here's our step-by-step process to landing on a shade you'll love for years.", date: "2025-03-12" },
  { slug: "interior-vs-exterior-paint", title: "Interior vs. Exterior Paint: What's the Real Difference?", excerpt: "Beyond the obvious, there are big differences in formulation, durability, and price. Here's what every homeowner should know.", date: "2025-02-27" },
  { slug: "cabinet-refinishing-guide", title: "Cabinet Refinishing vs. Replacement — Which Saves More?", excerpt: "Cabinet refinishing can save you 60–70% over replacement. Here's how to decide which is right for your kitchen.", date: "2025-02-10" },
  { slug: "best-time-to-paint-exterior", title: "When Is the Best Time of Year to Paint Your Home's Exterior?", excerpt: "Temperature, humidity, and rain all affect paint adhesion. Here's the ideal window for a flawless exterior finish.", date: "2025-01-28" },
  { slug: "low-voc-paint-benefits", title: "Why We Use Low-VOC Paints (and Why You Should Care)", excerpt: "Low-VOC paints are healthier for your family, better for the environment, and the quality has caught up. Here's the breakdown.", date: "2025-01-14" },
  { slug: "prep-makes-the-paint-job", title: "Why Prep Work Is 80% of a Great Paint Job", excerpt: "The work you don't see is what makes the work you see last. Here's why we never skip the boring steps.", date: "2024-12-30" },
];

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escapeXml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const fileExists = async (p) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};

// ----- Build sitemap routes -----
const today = new Date().toISOString().slice(0, 10);
const staticRoutes = [
  { loc: "/", changefreq: "weekly", priority: "1.0" },
  { loc: "/gallery", changefreq: "monthly", priority: "0.7" },
  { loc: "/blog", changefreq: "weekly", priority: "0.7" },
  { loc: "/contact", changefreq: "monthly", priority: "0.8" },
  { loc: "/reviews", changefreq: "monthly", priority: "0.7" },
  { loc: "/terms", changefreq: "yearly", priority: "0.2" },
  { loc: "/privacy", changefreq: "yearly", priority: "0.2" },
];

const serviceRoutes = services.map((s) => ({
  loc: `/services/${s.slug}`,
  changefreq: "monthly",
  priority: "0.9",
}));
const areaRoutes = areas.map((a) => ({
  loc: `/areas/${a.toLowerCase()}`,
  changefreq: "monthly",
  priority: "0.8",
}));
const blogRoutes = blogPosts.map((p) => ({
  loc: `/blog/${p.slug}`,
  lastmod: p.date,
  changefreq: "monthly",
  priority: "0.6",
}));

const allSitemapEntries = [
  ...staticRoutes,
  ...serviceRoutes,
  ...areaRoutes,
  ...blogRoutes,
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allSitemapEntries
  .map(
    (e) => `  <url>
    <loc>${escapeXml(SITE_URL + e.loc)}</loc>
    <lastmod>${e.lastmod || today}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

// ----- Prerender helpers -----
const buildJsonLdForRoute = (route) => {
  const blocks = [];

  if (route.path === "/") {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        ["Can you provide references from past clients?", "Absolutely. You can read reviews on our site, and we're happy to provide direct references for similar projects on request."],
        ["What sets you apart from other painting contractors?", "Meticulous prep, premium paints, and clear communication from start to finish. We treat every home like it's our own."],
        ["What types of services do you offer?", "Full residential and commercial painting — interior, exterior, cabinet refinishing, pressure washing, and specialty finishes."],
        ["Is there a fee for a consultation or estimate?", "No — Elite Painting Solutions offers complimentary in-home estimates to all prospective clients."],
        ["What kind of paint do you use?", "Premium-grade paints from Sherwin-Williams and Benjamin Moore, including low-VOC and zero-VOC options."],
        ["Do you offer a warranty on your work?", "Yes. We stand behind our craftsmanship with a workmanship warranty, plus the manufacturer's paint warranty on all materials."],
      ].map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }

  if (route.kind === "service") {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "Service",
      name: route.title,
      serviceType: route.title,
      description: route.description,
      provider: { "@id": `${SITE_URL}/#business` },
      areaServed: areas,
      url: `${SITE_URL}${route.path}`,
    });
    blocks.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Services", item: `${SITE_URL}/#services` },
        { "@type": "ListItem", position: 2, name: route.title, item: `${SITE_URL}${route.path}` },
      ],
    });
  }

  if (route.kind === "area") {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Service Areas", item: `${SITE_URL}/#areas` },
        { "@type": "ListItem", position: 2, name: route.areaName, item: `${SITE_URL}${route.path}` },
      ],
    });
  }

  if (route.kind === "blog-post") {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 2, name: route.title, item: `${SITE_URL}${route.path}` },
      ],
    });
    blocks.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: route.title,
      description: route.description,
      url: `${SITE_URL}${route.path}`,
      datePublished: route.datePublished,
      dateModified: route.datePublished,
      image: OG_IMAGE,
      author: { "@type": "Organization", name: SITE_NAME, "@id": `${SITE_URL}/#organization` },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": `${SITE_URL}${route.path}` },
    });
  }

  return blocks;
};

const renderHtmlFor = (template, route) => {
  const canonical = `${SITE_URL}${route.path}`;
  const title = escapeHtml(route.title);
  const description = escapeHtml(route.description);
  const ogType = route.ogType || "website";

  let html = template;

  // <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);

  // <meta name="description">
  html = html.replace(
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${description}" />`,
  );

  // canonical
  html = html.replace(
    /<link\s+rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${canonical}" />`,
  );

  // og:title
  html = html.replace(
    /<meta\s+property="og:title"[^>]*>/,
    `<meta property="og:title" content="${title}" />`,
  );
  // og:description
  html = html.replace(
    /<meta\s+property="og:description"[^>]*>/,
    `<meta property="og:description" content="${description}" />`,
  );
  // og:url
  html = html.replace(
    /<meta\s+property="og:url"[^>]*>/,
    `<meta property="og:url" content="${canonical}" />`,
  );
  // og:type
  html = html.replace(
    /<meta\s+property="og:type"[^>]*>/,
    `<meta property="og:type" content="${ogType}" />`,
  );

  // twitter:title / description
  html = html.replace(
    /<meta\s+name="twitter:title"[^>]*>/,
    `<meta name="twitter:title" content="${title}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[^>]*>/,
    `<meta name="twitter:description" content="${description}" />`,
  );

  // Per-route JSON-LD blocks: append before </head>
  const blocks = buildJsonLdForRoute(route);
  if (blocks.length > 0) {
    const scriptTags = blocks
      .map(
        (b) =>
          `    <script type="application/ld+json" data-route-jsonld="true">${JSON.stringify(
            b,
          ).replace(/</g, "\\u003c")}</script>`,
      )
      .join("\n");
    html = html.replace(/<\/head>/, `${scriptTags}\n  </head>`);
  }

  return html;
};

const main = async () => {
  if (!(await fileExists(DIST))) {
    console.error(`[postbuild] dist directory not found at ${DIST}`);
    process.exitCode = 1;
    return;
  }

  // Sitemap + robots.txt
  await writeFile(resolve(DIST, "sitemap.xml"), sitemapXml, "utf8");
  console.log("[postbuild] sitemap.xml written");

  // Ensure robots.txt is in place
  const robotsSrc = resolve(ROOT, "public/robots.txt");
  const robotsDst = resolve(DIST, "robots.txt");
  if (!(await fileExists(robotsDst)) && (await fileExists(robotsSrc))) {
    await copyFile(robotsSrc, robotsDst);
  }

  // Prerender per-route HTML
  const indexPath = resolve(DIST, "index.html");
  const template = await readFile(indexPath, "utf8");

  const routes = [];

  // Home: rewrite the root index.html with FAQ JSON-LD baked in
  routes.push({
    path: "/",
    title: "Elite Painting Solutions | Top-Rated Local Painters — Free Quotes",
    description: DEFAULT_DESCRIPTION,
    kind: "home",
  });

  for (const s of services) {
    routes.push({
      path: `/services/${s.slug}`,
      title: `${s.title} | Elite Painting Solutions — Licensed & Insured Painters`,
      description: `${s.description} Free estimates from Elite Painting Solutions — fully licensed and insured. Call today.`,
      kind: "service",
      ...s,
    });
  }

  for (const a of areas) {
    routes.push({
      path: `/areas/${a.toLowerCase()}`,
      title: `Professional Painters in ${a} | Elite Painting Solutions`,
      description: `Elite Painting Solutions provides expert interior, exterior, cabinet, and commercial painting in ${a}. Fully licensed and insured. Free estimates — call today.`,
      kind: "area",
      areaName: a,
    });
  }

  for (const p of blogPosts) {
    routes.push({
      path: `/blog/${p.slug}`,
      title: `${p.title} | Elite Painting Solutions Blog`,
      description: p.excerpt,
      kind: "blog-post",
      ogType: "article",
      datePublished: new Date(p.date).toISOString(),
    });
  }

  routes.push({
    path: "/blog",
    title: "Painting Tips & Advice | Elite Painting Solutions Blog",
    description:
      "Expert painting tips, color selection guides, and home improvement advice from Elite Painting Solutions. Learn from professional painters with 30+ years of experience.",
    kind: "page",
  });
  routes.push({
    path: "/gallery",
    title: "Project Gallery | Elite Painting Solutions",
    description:
      "Browse our portfolio of interior, exterior, and cabinet painting projects. See the quality and craftsmanship that earned us 5-star reviews.",
    kind: "page",
  });
  routes.push({
    path: "/contact",
    title: "Contact Elite Painting Solutions | Get a Free Quote Today",
    description:
      "Contact Elite Painting Solutions for a free same-day painting quote. Call (772) 539-2115 or send a message — we respond fast.",
    kind: "page",
  });
  routes.push({
    path: "/reviews",
    title: "Customer Reviews | Elite Painting Solutions",
    description:
      "Read what our customers say about Elite Painting Solutions. 5-star reviews for interior, exterior, and cabinet painting.",
    kind: "page",
  });
  routes.push({
    path: "/terms",
    title: "Terms of Service | Elite Painting Solutions",
    description: "Terms of service for Elite Painting Solutions.",
    kind: "page",
  });
  routes.push({
    path: "/privacy",
    title: "Privacy Policy | Elite Painting Solutions",
    description: "Privacy policy for Elite Painting Solutions.",
    kind: "page",
  });

  let count = 0;
  for (const route of routes) {
    const html = renderHtmlFor(template, route);
    if (route.path === "/") {
      // Overwrite root index.html with home-tuned variant (FAQ JSON-LD baked in)
      await writeFile(indexPath, html, "utf8");
    } else {
      const target = resolve(DIST, route.path.replace(/^\//, ""), "index.html");
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, html, "utf8");
    }
    count++;
  }

  console.log(`[postbuild] prerendered ${count} routes`);
};

main().catch((err) => {
  console.error("[postbuild] failed:", err);
  process.exit(1);
});
