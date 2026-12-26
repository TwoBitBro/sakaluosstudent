import type { Metadata } from "next";
import type { Viewport } from "next";
import StartupBranding from "@/components/StartupBranding";
import "./globals.css";
import "./redesign.css";
import "./craft.css";
import "./rebuild.css";
import "./editorial.css";
import "./studio-final.css";
import "./edukids-peak.css";
import "./polish-final.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://sakaluosstudent.vercel.app"),
  title: {
    default: "Student OS — One platform. Every student’s academic life.",
    template: "%s | Student OS",
  },
  description: "Plan your study, find your focus, and learn with AI in a calm, private academic workspace.",
  applicationName: "Student OS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Student OS", statusBarStyle: "default" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Student OS",
    title: "Student OS — One platform. Every student’s academic life.",
    description: "Plan your study, find your focus, and learn with AI in a calm, private academic workspace.",
    images: [{
      url: "/opengraph-image",
      width: 1200,
      height: 630,
      alt: "Student OS, your calm academic workspace",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Student OS — One platform. Every student’s academic life.",
    description: "Plan your study, find your focus, and learn with AI in a calm, private academic workspace.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [{ url: "/branding/app-icon.png", type: "image/png", sizes: "1024x1024" }],
    apple: [{ url: "/apple-icon" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0e15",
  viewportFit: "cover",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Student OS",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web, Android",
  url: "https://sakaluosstudent.vercel.app/",
  description:
    "Free, calm, private, local-first study workspace for students with AI tutor, Sujo Live voice chat, Pomodoro focus timer, timetable, flashcards, and 1v1 Study Duels.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <StartupBranding />
        {children}
      </body>
    </html>
  );
}
