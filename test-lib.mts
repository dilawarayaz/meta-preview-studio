// Unit tests for lib/meta.ts — run with: npx tsx test-lib.mts (or node --experimental-strip-types)
import {
  estimatePixelWidth,
  truncateToPixelWidth,
  googleTitlePreview,
  googleDescPreview,
  slugFromUrl,
  domainFromUrl,
  isValidUrl,
  scoreMeta,
  generateMetaTags,
  PRESETS,
  EMPTY_INPUT,
  type MetaInput,
} from "./lib/meta.ts";

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, extra?: string) {
  if (cond) {
    passed++;
    console.log(`PASS ${name}`);
  } else {
    failed++;
    console.log(`FAIL ${name}${extra ? " — " + extra : ""}`);
  }
}

// Pixel width: narrow vs wide characters
check("narrow chars are cheaper than wide", estimatePixelWidth("iiii") < estimatePixelWidth("wwww"));
check("short title fits in 600px", estimatePixelWidth("Hello world") < 600);
check("long title exceeds 600px", estimatePixelWidth("How to Learn TypeScript in 30 Days — A Practical Roadmap for Beginners and Beyond") > 600);

// Truncation
const longTitle = "How to Learn TypeScript in 30 Days — A Practical Roadmap for Beginners and Beyond";
const truncated = truncateToPixelWidth(longTitle, 600);
check("truncation adds ellipsis", truncated.endsWith("…"));
check("truncated title fits 600px", estimatePixelWidth(truncated) <= 600);
check("short title untouched", truncateToPixelWidth("Hello", 600) === "Hello");

// Google previews
check("google title preview truncates", googleTitlePreview(longTitle).endsWith("…"));
check("google desc preview truncates at 160", googleDescPreview("x".repeat(200)).length === 160);
check("google desc short untouched", googleDescPreview("short") === "short");

// URL helpers
check("slug extracted", slugFromUrl("https://example.dev/blog/learn-typescript/") === "learn-typescript");
check("slug root empty", slugFromUrl("https://example.dev/") === "");
check("domain strips www", domainFromUrl("https://www.example.dev/x") === "example.dev");
check("valid url true", isValidUrl("https://example.dev/page"));
check("invalid url false", !isValidUrl("not a url"));
check("url without scheme valid", isValidUrl("example.dev/page"));

// Scoring — perfect input scores 100 (or near)
const perfect: MetaInput = {
  title: "How to Learn TypeScript in 30 Days — A Practical Guide",
  description:
    "A realistic 30-day TypeScript roadmap for JavaScript developers: what to learn each week, the projects to build, and the mistakes to avoid along the way.",
  url: "https://example.dev/blog/learn-typescript-in-30-days",
  siteName: "Example Dev",
  ogTitle: "Learn TypeScript in 30 Days — A Practical Roadmap",
  ogDescription: "The 30-day TypeScript roadmap I wish I had: weekly goals, real projects, and mistakes to skip.",
  ogImage: "https://example.dev/og/cover.png",
  twitterHandle: "@exampledev",
  twitterCard: "summary_large_image",
};
const perfectScore = scoreMeta(perfect);
check("perfect input scores >= 90", perfectScore.score >= 90, `got ${perfectScore.score}`);
check("perfect input has 8 checks", perfectScore.checks.length === 8);
check("perfect verdict publish-ready", perfectScore.verdict.includes("Publish-ready"));

// Empty input scores low
const emptyScore = scoreMeta(EMPTY_INPUT);
check("empty input scores < 30", emptyScore.score < 30, `got ${emptyScore.score}`);
check("empty input has fails", emptyScore.checks.some((c) => c.status === "fail"));

// Short title warns
const shortTitle = scoreMeta({ ...perfect, title: "TypeScript Guide" });
check("short title warns", shortTitle.checks.find((c) => c.id === "title")?.status === "warn");

// Underscore slug warns
const badSlug = scoreMeta({ ...perfect, url: "https://example.dev/blog/learn_TypeScript_Guide" });
check("underscore slug warns", badSlug.checks.find((c) => c.id === "url")?.status === "warn");

// No image fails og-image
const noImage = scoreMeta({ ...perfect, ogImage: "" });
check("no image fails", noImage.checks.find((c) => c.id === "og-image")?.status === "fail");

// Data-URL image warns (not public)
const dataImage = scoreMeta({ ...perfect, ogImage: "data:image/png;base64,AAAA" });
check("data-url image warns", dataImage.checks.find((c) => c.id === "og-image")?.status === "warn");

// Tag generation
const tags = generateMetaTags(perfect);
check("tags include title", tags.includes("<title>How to Learn TypeScript"));
check("tags include description", tags.includes('name="description"'));
check("tags include og:image with dims", tags.includes('og:image:width" content="1200"'));
check("tags include twitter card large", tags.includes('twitter:card" content="summary_large_image"'));
check("tags include creator handle", tags.includes('twitter:creator" content="@exampledev"'));
check("tags escape html", generateMetaTags({ ...perfect, title: 'A "quoted" <title> & more' }).includes("&quot;"));
check("tags skip data-url image", !generateMetaTags({ ...perfect, ogImage: "data:image/png;base64,AAAA" }).includes("og:image"));

// Presets all score well
for (const p of PRESETS) {
  const s = scoreMeta(p.input);
  check(`preset "${p.name}" scores >= 85`, s.score >= 85, `got ${s.score}`);
}
check("3 presets", PRESETS.length === 3);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
