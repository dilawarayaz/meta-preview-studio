// MetaPreview Studio — core logic (pure, unit-testable, no DOM needed).
// Google truncates titles at ~600px on desktop; we estimate pixel width with a
// per-character width table tuned for Arial 20px (Google's title font size).

export interface MetaInput {
  title: string;
  description: string;
  url: string;
  siteName: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterHandle: string;
  twitterCard: "summary_large_image" | "summary";
}

export interface CheckResult {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
  points: number;
  maxPoints: number;
}

export interface ScoreResult {
  score: number; // 0-100
  verdict: string;
  checks: CheckResult[];
}

// Average glyph widths (px) for Arial at 20px, measured from common tables.
// Narrow (i, l, j, t, f, . , , ' '), medium (most letters), wide (m, w, M, W).
const NARROW = new Set("iljtf.,'!|;:()[]{} ".split(""));
const WIDE = new Set("mwMW%@".split(""));
const MEDIUM_WIDE = new Set("ABCDEFGHKNOPQRSTUVXYZ".split(""));

export function estimatePixelWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    if (NARROW.has(ch)) w += 5.5;
    else if (WIDE.has(ch)) w += 15;
    else if (MEDIUM_WIDE.has(ch)) w += 13;
    else if (ch >= "0" && ch <= "9") w += 11;
    else w += 10.5;
  }
  return Math.round(w);
}

export const GOOGLE_TITLE_PX_LIMIT = 600;
export const GOOGLE_DESC_CHAR_LIMIT = 160;

export function truncateToPixelWidth(text: string, maxPx: number): string {
  if (estimatePixelWidth(text) <= maxPx) return text;
  let out = "";
  for (const ch of text) {
    if (estimatePixelWidth(out + ch + "…") > maxPx) return out.trimEnd() + "…";
    out += ch;
  }
  return out + "…";
}

export function googleTitlePreview(title: string): string {
  return truncateToPixelWidth(title.trim(), GOOGLE_TITLE_PX_LIMIT);
}

export function googleDescPreview(description: string): string {
  const d = description.trim();
  return d.length <= GOOGLE_DESC_CHAR_LIMIT ? d : d.slice(0, GOOGLE_DESC_CHAR_LIMIT - 1).trimEnd() + "…";
}

export function slugFromUrl(url: string): string {
  try {
    const u = new URL(url.startsWith("http") ? url : "https://" + url);
    const path = u.pathname.replace(/\/$/, "");
    const last = path.split("/").filter(Boolean).pop() ?? "";
    return decodeURIComponent(last);
  } catch {
    return "";
  }
}

export function domainFromUrl(url: string): string {
  try {
    const u = new URL(url.startsWith("http") ? url : "https://" + url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isValidUrl(url: string): boolean {
  try {
    const u = new URL(url.startsWith("http") ? url : "https://" + url);
    return u.hostname.includes(".");
  } catch {
    return false;
  }
}

export function scoreMeta(input: MetaInput): ScoreResult {
  const checks: CheckResult[] = [];
  const title = input.title.trim();
  const desc = input.description.trim();
  const ogTitle = input.ogTitle.trim();
  const ogDesc = input.ogDescription.trim();
  const ogImage = input.ogImage.trim();
  const url = input.url.trim();

  // 1. Title present + length
  if (!title) {
    checks.push({ id: "title", label: "Page title", status: "fail", detail: "No title set — Google will invent one for you.", points: 0, maxPoints: 20 });
  } else {
    const px = estimatePixelWidth(title);
    if (title.length >= 50 && title.length <= 60 && px <= GOOGLE_TITLE_PX_LIMIT) {
      checks.push({ id: "title", label: "Page title", status: "pass", detail: `${title.length} characters, ~${px}px — right in the 50–60 sweet spot.`, points: 20, maxPoints: 20 });
    } else if (px > GOOGLE_TITLE_PX_LIMIT) {
      checks.push({ id: "title", label: "Page title", status: "warn", detail: `${title.length} characters but ~${px}px wide — Google will cut it off at ~600px.`, points: 12, maxPoints: 20 });
    } else if (title.length < 30) {
      checks.push({ id: "title", label: "Page title", status: "warn", detail: `Only ${title.length} characters — too short to say much. Aim for 50–60.`, points: 12, maxPoints: 20 });
    } else {
      checks.push({ id: "title", label: "Page title", status: "warn", detail: `${title.length} characters — close, but the ideal range is 50–60.`, points: 15, maxPoints: 20 });
    }
  }

  // 2. Description present + length
  if (!desc) {
    checks.push({ id: "description", label: "Meta description", status: "fail", detail: "No description — Google will grab random text from the page.", points: 0, maxPoints: 20 });
  } else if (desc.length >= 150 && desc.length <= 160) {
    checks.push({ id: "description", label: "Meta description", status: "pass", detail: `${desc.length} characters — right in the 150–160 sweet spot.`, points: 20, maxPoints: 20 });
  } else if (desc.length >= 120 && desc.length <= 170) {
    checks.push({ id: "description", label: "Meta description", status: "warn", detail: `${desc.length} characters — close, but 150–160 is ideal.`, points: 14, maxPoints: 20 });
  } else if (desc.length < 120) {
    checks.push({ id: "description", label: "Meta description", status: "warn", detail: `Only ${desc.length} characters — you have room to sell the click.`, points: 12, maxPoints: 20 });
  } else {
    checks.push({ id: "description", label: "Meta description", status: "warn", detail: `${desc.length} characters — Google cuts descriptions at ~160.`, points: 12, maxPoints: 20 });
  }

  // 3. URL readable
  if (!url) {
    checks.push({ id: "url", label: "URL / slug", status: "fail", detail: "No URL set.", points: 0, maxPoints: 10 });
  } else if (!isValidUrl(url)) {
    checks.push({ id: "url", label: "URL / slug", status: "fail", detail: "That doesn't look like a valid URL.", points: 0, maxPoints: 10 });
  } else {
    const slug = slugFromUrl(url);
    const problems: string[] = [];
    if (slug.includes("_")) problems.push("underscores (use hyphens)");
    if (slug !== slug.toLowerCase()) problems.push("uppercase letters");
    if (slug.length > 60) problems.push("very long slug");
    if (!slug) problems.push("no readable slug");
    if (problems.length === 0) {
      checks.push({ id: "url", label: "URL / slug", status: "pass", detail: `Clean, readable slug: /${slug}`, points: 10, maxPoints: 10 });
    } else {
      checks.push({ id: "url", label: "URL / slug", status: "warn", detail: `Slug has ${problems.join(", ")}.`, points: 6, maxPoints: 10 });
    }
  }

  // 4. OG title
  if (ogTitle) {
    checks.push({ id: "og-title", label: "Open Graph title", status: "pass", detail: "Set — social shares will show this title.", points: 10, maxPoints: 10 });
  } else if (title) {
    checks.push({ id: "og-title", label: "Open Graph title", status: "warn", detail: "Empty — social sites will fall back to your page title. Fine, but explicit is better.", points: 7, maxPoints: 10 });
  } else {
    checks.push({ id: "og-title", label: "Open Graph title", status: "fail", detail: "Missing, and there's no page title to fall back to.", points: 0, maxPoints: 10 });
  }

  // 5. OG description
  if (ogDesc) {
    checks.push({ id: "og-desc", label: "Open Graph description", status: "pass", detail: "Set — social shares will show this text.", points: 10, maxPoints: 10 });
  } else if (desc) {
    checks.push({ id: "og-desc", label: "Open Graph description", status: "warn", detail: "Empty — social sites will fall back to your meta description.", points: 7, maxPoints: 10 });
  } else {
    checks.push({ id: "og-desc", label: "Open Graph description", status: "fail", detail: "Missing, and there's no meta description to fall back to.", points: 0, maxPoints: 10 });
  }

  // 6. OG image
  if (!ogImage) {
    checks.push({ id: "og-image", label: "Social share image", status: "fail", detail: "No image — shares will look plain or show a random image.", points: 0, maxPoints: 15 });
  } else if (ogImage.startsWith("data:")) {
    checks.push({ id: "og-image", label: "Social share image", status: "warn", detail: "Image uploaded for preview — remember to host it at a public URL (1200×630 works best).", points: 10, maxPoints: 15 });
  } else if (ogImage.startsWith("https://")) {
    checks.push({ id: "og-image", label: "Social share image", status: "pass", detail: "Public HTTPS image set — use 1200×630 for the best-looking cards.", points: 15, maxPoints: 15 });
  } else {
    checks.push({ id: "og-image", label: "Social share image", status: "warn", detail: "Image URL should be absolute and HTTPS.", points: 8, maxPoints: 15 });
  }

  // 7. Twitter card
  if (input.twitterCard === "summary_large_image" && ogImage) {
    checks.push({ id: "twitter", label: "X (Twitter) card", status: "pass", detail: "Large-image card — the most eye-catching format on X.", points: 10, maxPoints: 10 });
  } else if (input.twitterCard === "summary") {
    checks.push({ id: "twitter", label: "X (Twitter) card", status: "warn", detail: "Small summary card — switch to Large image for more impact.", points: 6, maxPoints: 10 });
  } else {
    checks.push({ id: "twitter", label: "X (Twitter) card", status: "warn", detail: "Large-image card selected, but no image — X will show a small card instead.", points: 5, maxPoints: 10 });
  }

  // 8. Topic match: description echoes the title
  const titleWords = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  const descLower = desc.toLowerCase();
  const overlap = titleWords.filter((w) => descLower.includes(w)).length;
  if (!title || !desc) {
    checks.push({ id: "topic", label: "Title ↔ description match", status: "fail", detail: "Need both a title and a description to compare.", points: 0, maxPoints: 5 });
  } else if (overlap >= 2) {
    checks.push({ id: "topic", label: "Title ↔ description match", status: "pass", detail: `Description repeats ${overlap} key words from the title — clear topic match.`, points: 5, maxPoints: 5 });
  } else if (overlap === 1) {
    checks.push({ id: "topic", label: "Title ↔ description match", status: "warn", detail: "Description barely mentions the title topic — echo a keyword or two.", points: 3, maxPoints: 5 });
  } else {
    checks.push({ id: "topic", label: "Title ↔ description match", status: "warn", detail: "Description doesn't mention the title topic at all.", points: 1, maxPoints: 5 });
  }

  const total = checks.reduce((s, c) => s + c.points, 0);
  const max = checks.reduce((s, c) => s + c.maxPoints, 0);
  const score = Math.round((total / max) * 100);
  const verdict =
    score >= 90
      ? "Publish-ready — this will look great everywhere."
      : score >= 75
        ? "Strong — fix the warnings and it's ready to ship."
        : score >= 55
          ? "Getting there — a few important gaps to close."
          : "Needs work — fill in the missing pieces first.";

  return { score, verdict, checks };
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateMetaTags(input: MetaInput): string {
  const title = input.title.trim();
  const desc = input.description.trim();
  const url = input.url.trim();
  const site = input.siteName.trim();
  const ogTitle = input.ogTitle.trim() || title;
  const ogDesc = input.ogDescription.trim() || desc;
  const ogImage = input.ogImage.trim();
  const handle = input.twitterHandle.trim().replace(/^@/, "");
  const lines: string[] = [];
  lines.push(`<!-- Primary meta tags -->`);
  if (title) lines.push(`<title>${escapeHtml(title)}</title>`);
  if (desc) lines.push(`<meta name="description" content="${escapeHtml(desc)}" />`);
  if (url) lines.push(`<link rel="canonical" href="${escapeHtml(url)}" />`);
  lines.push(``);
  lines.push(`<!-- Open Graph / Facebook / LinkedIn -->`);
  lines.push(`<meta property="og:type" content="website" />`);
  if (url) lines.push(`<meta property="og:url" content="${escapeHtml(url)}" />`);
  if (ogTitle) lines.push(`<meta property="og:title" content="${escapeHtml(ogTitle)}" />`);
  if (ogDesc) lines.push(`<meta property="og:description" content="${escapeHtml(ogDesc)}" />`);
  if (ogImage && !ogImage.startsWith("data:")) lines.push(`<meta property="og:image" content="${escapeHtml(ogImage)}" />`);
  if (ogImage && !ogImage.startsWith("data:")) lines.push(`<meta property="og:image:width" content="1200" />`);
  if (ogImage && !ogImage.startsWith("data:")) lines.push(`<meta property="og:image:height" content="630" />`);
  if (site) lines.push(`<meta property="og:site_name" content="${escapeHtml(site)}" />`);
  lines.push(``);
  lines.push(`<!-- X (Twitter) -->`);
  lines.push(`<meta name="twitter:card" content="${input.twitterCard}" />`);
  if (url) lines.push(`<meta name="twitter:url" content="${escapeHtml(url)}" />`);
  if (ogTitle) lines.push(`<meta name="twitter:title" content="${escapeHtml(ogTitle)}" />`);
  if (ogDesc) lines.push(`<meta name="twitter:description" content="${escapeHtml(ogDesc)}" />`);
  if (ogImage && !ogImage.startsWith("data:")) lines.push(`<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`);
  if (handle) lines.push(`<meta name="twitter:creator" content="@${escapeHtml(handle)}" />`);
  return lines.join("\n");
}

export interface Preset {
  id: string;
  name: string;
  blurb: string;
  input: MetaInput;
}

export const PRESETS: Preset[] = [
  {
    id: "blog",
    name: "Blog post",
    blurb: "A how-to article that should rank and get shared.",
    input: {
      title: "How to Learn TypeScript in 30 Days — A Practical Roadmap for Beginners",
      description:
        "A realistic 30-day TypeScript roadmap for JavaScript developers: what to learn each week, the projects to build, and the mistakes to avoid along the way.",
      url: "https://example.dev/blog/learn-typescript-in-30-days",
      siteName: "Example Dev",
      ogTitle: "Learn TypeScript in 30 Days — A Practical Roadmap",
      ogDescription:
        "The 30-day TypeScript roadmap I wish I had: weekly goals, real projects, and the mistakes to skip.",
      ogImage: "https://example.dev/og/learn-typescript.png",
      twitterHandle: "@exampledev",
      twitterCard: "summary_large_image",
    },
  },
  {
    id: "product",
    name: "Product page",
    blurb: "A SaaS landing page that needs clicks from search.",
    input: {
      title: "FocusFlow — Pomodoro Timer & Focus Tracker for Deep Work",
      description:
        "FocusFlow turns your workday into focused 25-minute sprints with tasks, streaks and weekly stats. Free forever, no sign-up — start in seconds.",
      url: "https://focusflow.app/",
      siteName: "FocusFlow",
      ogTitle: "FocusFlow — Focus in 25-minute sprints",
      ogDescription:
        "Turn your workday into focused 25-minute sprints. Free Pomodoro timer with tasks, streaks and stats.",
      ogImage: "https://focusflow.app/og/cover.png",
      twitterHandle: "@focusflowapp",
      twitterCard: "summary_large_image",
    },
  },
  {
    id: "portfolio",
    name: "Portfolio",
    blurb: "A developer portfolio that should impress recruiters.",
    input: {
      title: "Dilawar Ayaz — Full Stack Developer | Next.js, TypeScript, Node.js",
      description:
        "Full Stack Developer building fast, modern web apps with Next.js, TypeScript and Node.js. View my projects, tools and open-source work — and hire me for your next build.",
      url: "https://dilawarayaz.dev/",
      siteName: "Dilawar Ayaz",
      ogTitle: "Dilawar Ayaz — Full Stack Developer",
      ogDescription:
        "Building fast, modern web apps with Next.js, TypeScript and Node.js. See my projects and tools.",
      ogImage: "https://dilawarayaz.dev/og/portfolio.png",
      twitterHandle: "@dilawarayaz",
      twitterCard: "summary_large_image",
    },
  },
];

export const EMPTY_INPUT: MetaInput = {
  title: "",
  description: "",
  url: "",
  siteName: "",
  ogTitle: "",
  ogDescription: "",
  ogImage: "",
  twitterHandle: "",
  twitterCard: "summary_large_image",
};
