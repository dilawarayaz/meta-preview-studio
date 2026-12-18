import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MetaPreview Studio — See How Your Page Looks on Google & Social Media",
  description:
    "Type your page title, description and URL, then preview exactly how it will look in Google search results and on X, Facebook and LinkedIn — with a live SEO score, plain-English fixes and copy-ready meta tags. Free, no sign-up, 100% client-side.",
  keywords: [
    "meta preview",
    "seo preview",
    "google serp preview",
    "social card preview",
    "open graph preview",
    "twitter card preview",
    "meta tags generator",
    "seo checker",
    "serp simulator",
    "og image preview",
  ],
  openGraph: {
    title: "MetaPreview Studio — See How Your Page Looks on Google & Social",
    description:
      "Preview your page in Google search results and on X, Facebook and LinkedIn before you publish — with a live SEO score and copy-ready meta tags.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
