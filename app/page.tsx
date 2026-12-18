"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  EMPTY_INPUT,
  PRESETS,
  domainFromUrl,
  estimatePixelWidth,
  generateMetaTags,
  googleDescPreview,
  googleTitlePreview,
  scoreMeta,
  slugFromUrl,
  type MetaInput,
} from "../lib/meta";

const INPUT_KEY = "metapreview:input:v1";
const HISTORY_KEY = "metapreview:history:v1";

interface HistoryItem {
  name: string;
  when: string;
  score: number;
  input: MetaInput;
}

type PreviewTab = "google" | "x" | "facebook" | "linkedin";

function ScoreRing({ score }: { score: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const color = score >= 90 ? "#16a34a" : score >= 75 ? "#65a30d" : score >= 55 ? "#d97706" : "#dc2626";
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 84 84" className="h-20 w-20 -rotate-90">
        <circle cx="42" cy="42" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (score / 100) * c}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-extrabold leading-none" style={{ color }}>{score}</span>
        <span className="text-[10px] font-semibold text-slate-500">/ 100</span>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  textarea,
  rows,
  right,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  textarea?: boolean;
  rows?: number;
  right?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700">{label}</span>
        {right}
      </span>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows ?? 3}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      )}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function Counter({ n, ideal, unit }: { n: number; ideal: string; unit: string }) {
  return (
    <span className="text-xs font-medium text-slate-500">
      {n} {unit} · ideal {ideal}
    </span>
  );
}

export default function Home() {
  const [input, setInput] = useState<MetaInput>(PRESETS[0].input);
  const [tab, setTab] = useState<PreviewTab>("google");
  const [googleMobile, setGoogleMobile] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(INPUT_KEY);
      if (saved) setInput({ ...EMPTY_INPUT, ...JSON.parse(saved) });
      const h = localStorage.getItem(HISTORY_KEY);
      if (h) setHistory(JSON.parse(h));
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(INPUT_KEY, JSON.stringify(input));
    } catch {
      /* ignore */
    }
  }, [input, loaded]);

  const result = useMemo(() => scoreMeta(input), [input]);
  const tags = useMemo(() => generateMetaTags(input), [input]);
  const domain = domainFromUrl(input.url);
  const slug = slugFromUrl(input.url);
  const titlePx = estimatePixelWidth(input.title.trim());

  const set = (key: keyof MetaInput, value: string) => setInput((p) => ({ ...p, [key]: value }));

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied("error");
      setTimeout(() => setCopied(null), 2000);
    }
  };

  const downloadTags = () => {
    const blob = new Blob([tags], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "meta-tags.html";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const saveToHistory = () => {
    const name = input.title.trim() || input.url.trim() || "Untitled page";
    const item: HistoryItem = {
      name: name.length > 48 ? name.slice(0, 48) + "…" : name,
      when: new Date().toLocaleString(),
      score: result.score,
      input,
    };
    const next = [item, ...history.filter((h) => h.name !== item.name)].slice(0, 8);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const onImageFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set("ogImage", String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };

  const ogTitle = input.ogTitle.trim() || input.title.trim();
  const ogDesc = input.ogDescription.trim() || input.description.trim();
  const hasImage = input.ogImage.trim().length > 0;

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: "google", label: "Google" },
    { id: "x", label: "X (Twitter)" },
    { id: "facebook", label: "Facebook" },
    { id: "linkedin", label: "LinkedIn" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              MetaPreview <span className="text-indigo-600">Studio</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              See exactly how your page will look on Google, X, Facebook and LinkedIn —{" "}
              <strong>before</strong> you publish. Type your title and description, get a live SEO
              score with plain-English fixes, and copy ready-to-paste meta tags.
            </p>
          </div>
          <div className="rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Free · No sign-up · Nothing uploaded</p>
            <p className="mt-1 text-xs text-slate-500">Everything runs in your browser.</p>
          </div>
        </div>
        {/* Presets */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-700">Try an example:</span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => setInput(p.input)}
              title={p.blurb}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
            >
              {p.name}
            </button>
          ))}
          <button
            onClick={() => setInput(EMPTY_INPUT)}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Start blank
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: inputs */}
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 lg:col-span-5">
          <h2 className="text-lg font-bold text-slate-900">Your page</h2>
          <p className="mb-4 text-sm text-slate-500">Fill these in — every preview updates live.</p>
          <div className="space-y-4">
            <Field
              label="Page title"
              value={input.title}
              onChange={(v) => set("title", v)}
              placeholder="e.g. How to Learn TypeScript in 30 Days — A Practical Roadmap"
              right={<Counter n={input.title.length} ideal="50–60" unit="chars" />}
              hint={`Google shows about 600px of title — yours is ~${titlePx}px${titlePx > 600 ? " (too wide, it will be cut off)" : ""}.`}
            />
            <Field
              label="Meta description"
              textarea
              rows={3}
              value={input.description}
              onChange={(v) => set("description", v)}
              placeholder="e.g. A realistic 30-day TypeScript roadmap: what to learn each week, the projects to build, and the mistakes to avoid."
              right={<Counter n={input.description.length} ideal="150–160" unit="chars" />}
              hint="This is the text under your title in Google — it sells the click."
            />
            <Field
              label="Page URL"
              value={input.url}
              onChange={(v) => set("url", v)}
              placeholder="https://example.com/blog/learn-typescript-in-30-days"
              hint={domain ? `Domain: ${domain}${slug ? ` · slug: /${slug}` : ""}` : "Include https:// and a readable, hyphenated slug."}
            />
            <Field
              label="Site name"
              value={input.siteName}
              onChange={(v) => set("siteName", v)}
              placeholder="e.g. Example Dev"
              hint="Shown in Google results and in the Open Graph site_name tag."
            />
            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-bold text-slate-800">Social sharing (Open Graph)</h3>
              <p className="mb-3 text-xs text-slate-500">Leave blank to fall back to your title and description.</p>
              <div className="space-y-4">
                <Field
                  label="Social title (og:title)"
                  value={input.ogTitle}
                  onChange={(v) => set("ogTitle", v)}
                  placeholder="Shorter, punchier version of your title"
                />
                <Field
                  label="Social description (og:description)"
                  textarea
                  rows={2}
                  value={input.ogDescription}
                  onChange={(v) => set("ogDescription", v)}
                  placeholder="One line that makes people want to click"
                />
                <div>
                  <span className="text-sm font-semibold text-slate-700">Share image (og:image)</span>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={input.ogImage.startsWith("data:") ? "" : input.ogImage}
                      onChange={(e) => set("ogImage", e.target.value)}
                      placeholder="https://example.com/og/cover.png"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Upload
                    </button>
                    {hasImage && (
                      <button
                        onClick={() => set("ogImage", "")}
                        className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onImageFile(e.target.files?.[0])}
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    Best size 1200×630. Uploaded images are only used for this preview — they never leave your device.
                  </span>
                  {hasImage && (
                    <img src={input.ogImage} alt="Share preview" className="mt-2 max-h-36 w-full rounded-lg object-cover ring-1 ring-slate-200" />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-semibold text-slate-700">X card type</span>
                    <select
                      value={input.twitterCard}
                      onChange={(e) => set("twitterCard", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="summary_large_image">Large image</option>
                      <option value="summary">Small summary</option>
                    </select>
                  </label>
                  <Field
                    label="X handle (optional)"
                    value={input.twitterHandle}
                    onChange={(v) => set("twitterHandle", v)}
                    placeholder="@yourhandle"
                  />
                </div>
              </div>
            </div>
            <button
              onClick={saveToHistory}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Save this check to history
            </button>
          </div>
        </section>

        {/* Right: score + previews */}
        <div className="space-y-6 lg:col-span-7">
          {/* Score */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing score={result.score} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-slate-900">SEO score</h2>
                <p className="text-sm text-slate-600">{result.verdict}</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {result.checks.map((c) => (
                <li key={c.id} className="flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                      c.status === "pass" ? "bg-green-600" : c.status === "warn" ? "bg-amber-500" : "bg-red-600"
                    }`}
                  >
                    {c.status === "pass" ? "✓" : c.status === "warn" ? "!" : "×"}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">
                      {c.label}{" "}
                      <span className="font-normal text-slate-500">
                        · {c.points}/{c.maxPoints} pts
                      </span>
                    </p>
                    <p className="text-sm text-slate-600">{c.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Previews */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Live previews</h2>
              <div className="flex rounded-lg bg-slate-100 p-1">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                      tab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {tab === "google" && (
              <div className="mt-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-sm text-slate-500">Device:</span>
                  <button
                    onClick={() => setGoogleMobile(false)}
                    className={`rounded-full px-3 py-1 text-sm font-medium ${!googleMobile ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}
                  >
                    Desktop
                  </button>
                  <button
                    onClick={() => setGoogleMobile(true)}
                    className={`rounded-full px-3 py-1 text-sm font-medium ${googleMobile ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}
                  >
                    Mobile
                  </button>
                </div>
                <div className={`rounded-xl border border-slate-200 bg-white p-4 ${googleMobile ? "mx-auto max-w-sm" : ""}`}>
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                      {(input.siteName || domain || "?").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{input.siteName || domain || "Your site"}</p>
                      <p className="truncate text-xs text-slate-500">
                        {domain ? `https://${domain}${slug ? "/" + slug : ""}` : "https://yoursite.com/your-page"}
                      </p>
                    </div>
                    <span className="ml-auto shrink-0 text-slate-400">⋮</span>
                  </div>
                  <a className="mt-1 block text-lg leading-6 text-[#1a0dab] hover:underline" style={{ fontSize: googleMobile ? 18 : 20 }}>
                    {googleTitlePreview(input.title) || "Your page title will appear here"}
                  </a>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {googleDescPreview(input.description) || "Your meta description will appear here — write one that makes people want to click."}
                  </p>
                  {titlePx > 600 && (
                    <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                      ⚠ Google will cut this title off at ~600px — the end is hidden above.
                    </p>
                  )}
                </div>
              </div>
            )}

            {tab === "x" && (
              <div className="mt-4">
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <div className="flex gap-3 p-4 pb-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-white">
                      {(input.siteName || "Y").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {input.siteName || "Your site"}{" "}
                        <span className="font-normal text-slate-500">
                          {input.twitterHandle ? `@${input.twitterHandle.replace(/^@/, "")}` : "@yourhandle"} · now
                        </span>
                      </p>
                      <p className="text-sm text-slate-800">Just published something new — check it out 👇</p>
                    </div>
                  </div>
                  <div className="mt-3">
                    {input.twitterCard === "summary_large_image" ? (
                      <>
                        {hasImage ? (
                          <img src={input.ogImage} alt="Link preview" className="aspect-[1200/630] w-full object-cover" />
                        ) : (
                          <div className="flex aspect-[1200/630] w-full items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                            <span className="px-4 text-center text-lg font-bold">No share image set — add one for a big, bold card</span>
                          </div>
                        )}
                        <div className="border-t border-slate-200 p-3">
                          <p className="text-sm font-bold text-slate-900">{ogTitle || "Your page title will appear here"}</p>
                          <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{ogDesc || "Your description will appear here."}</p>
                          <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                            <span>🔗</span> {domain || "yoursite.com"}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="mx-4 mb-4 flex overflow-hidden rounded-xl border border-slate-200">
                        {hasImage ? (
                          <img src={input.ogImage} alt="Link preview" className="h-28 w-28 shrink-0 object-cover" />
                        ) : (
                          <div className="flex h-28 w-28 shrink-0 items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-bold text-white">
                            {(input.siteName || "Y").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 p-3">
                          <p className="truncate text-sm font-bold text-slate-900">{ogTitle || "Your page title"}</p>
                          <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{ogDesc || "Your description will appear here."}</p>
                          <p className="mt-1 truncate text-sm text-slate-500">{domain || "yoursite.com"}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "facebook" && (
              <div className="mt-4">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-3 p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                      {(input.siteName || "Y").charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{input.siteName || "Your page"}</p>
                      <p className="text-xs text-slate-500">Just now · 🌐</p>
                    </div>
                  </div>
                  <p className="px-3 pb-3 text-sm text-slate-800">We just published something new — take a look!</p>
                  {hasImage ? (
                    <img src={input.ogImage} alt="Link preview" className="aspect-[1200/630] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[1200/630] w-full items-center justify-center bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                      <span className="px-4 text-center text-lg font-bold">No share image — Facebook will pick one (or none) for you</span>
                    </div>
                  )}
                  <div className="bg-slate-100 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{domain || "YOURSITE.COM"}</p>
                    <p className="mt-0.5 text-base font-semibold leading-6 text-slate-900">{ogTitle || "Your page title will appear here"}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{ogDesc || "Your description will appear here."}</p>
                  </div>
                </div>
              </div>
            )}

            {tab === "linkedin" && (
              <div className="mt-4">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-3 p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a66c2] text-sm font-bold text-white">
                      {(input.siteName || "Y").charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{input.siteName || "Your page"}</p>
                      <p className="text-xs text-slate-500">1,234 followers · Just now</p>
                    </div>
                  </div>
                  <p className="px-3 pb-3 text-sm text-slate-800">Excited to share our latest post — read it here 👇</p>
                  {hasImage ? (
                    <img src={input.ogImage} alt="Link preview" className="aspect-[1200/630] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[1200/630] w-full items-center justify-center bg-gradient-to-br from-[#0a66c2] to-indigo-700 text-white">
                      <span className="px-4 text-center text-lg font-bold">No share image — LinkedIn posts with images get far more clicks</span>
                    </div>
                  )}
                  <div className="border-t border-slate-200 bg-white p-3">
                    <p className="text-base font-semibold leading-6 text-slate-900">{ogTitle || "Your page title will appear here"}</p>
                    <p className="mt-0.5 text-sm text-slate-500">{domain || "yoursite.com"}</p>
                  </div>
                </div>
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Previews are close approximations of how each platform renders a link — exact fonts and cropping vary slightly.
            </p>
          </section>

          {/* Generated tags */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Copy-ready meta tags</h2>
                <p className="text-sm text-slate-500">Paste these into the &lt;head&gt; of your page.</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => copy(tags, "tags")}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  {copied === "tags" ? "Copied ✓" : "Copy tags"}
                </button>
                <button
                  onClick={downloadTags}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Download .html
                </button>
              </div>
            </div>
            <pre className="output mt-3 max-h-72 rounded-lg bg-slate-900 p-4 text-slate-100">{tags || "<!-- Fill in your page details to generate tags -->"}</pre>
          </section>
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Recent checks</h2>
            <button
              onClick={() => {
                setHistory([]);
                try {
                  localStorage.removeItem(HISTORY_KEY);
                } catch {
                  /* ignore */
                }
              }}
              className="text-sm font-medium text-red-600 hover:underline"
            >
              Clear history
            </button>
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {history.map((h, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 py-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${
                    h.score >= 90 ? "bg-green-100 text-green-700" : h.score >= 75 ? "bg-lime-100 text-lime-700" : h.score >= 55 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                  }`}
                >
                  {h.score}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{h.name}</span>
                <span className="text-xs text-slate-500">{h.when}</span>
                <button
                  onClick={() => setInput(h.input)}
                  className="rounded-lg border border-slate-300 px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Load
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* How it works */}
      <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-bold text-slate-900">How the score works</h2>
        <div className="mt-3 grid gap-4 text-sm leading-6 text-slate-600 sm:grid-cols-3">
          <div>
            <p className="font-semibold text-slate-800">Google truncates long titles</p>
            <p>Desktop results show about 600 pixels of title. A title can be 55 characters and still get cut off if it is full of wide letters — the pixel estimate above is the honest check.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Descriptions sell the click</p>
            <p>Google shows roughly 150–160 characters. Shorter wastes space; longer gets cut mid-sentence. Repeating a key word from the title tells Google the page is really about that topic.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Social cards need an image</p>
            <p>Without og:image, Facebook, LinkedIn and X guess — often badly. A 1200×630 image with a short, punchy og:title gets far more clicks than a bare link.</p>
          </div>
        </div>
      </section>

      <footer className="mt-8 text-center text-xs text-slate-400">
        MetaPreview Studio — built with Next.js, TypeScript &amp; Tailwind CSS. Your data never leaves your browser.
      </footer>
    </main>
  );
}
