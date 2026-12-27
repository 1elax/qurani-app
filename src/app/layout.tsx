import type { Metadata, Viewport } from "next";
import { SiteHeader } from "../components/layout/site-header";
import { PlayerProvider } from "../components/player/player-provider";
import { PlayerBar } from "../components/player/player-bar";
import { SiteFooter } from "../components/layout/site-footer";
import { SITE_NAME } from "../components/layout/brand-logo";
import { THEME_SCRIPT } from "../components/theme/theme-script";
import "../styles/globals.scss";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000")),
  title: {
    default: `${SITE_NAME} — القرآن الكريم`,
    template: `%s — ${SITE_NAME}`,
  },
  description:
    "اقرأ القرآن الكريم بترقيم مصحف المدينة، واطّلع على التفسير الميسّر، واستمع إلى التلاوات، واحفظ موضع قراءتك.",
  applicationName: SITE_NAME,
  icons: { apple: "/brand/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    locale: "ar_SA",
    siteName: SITE_NAME,
    images: [{ url: "/brand/open-graph.png", width: 1200, height: 630, alt: SITE_NAME }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3e9" },
    { media: "(prefers-color-scheme: dark)", color: "#11100e" },
  ],
};

/* The storefront: the light first, before anything is painted, then the
   frame the pages are read inside. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className="palette-root" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body>
        <PlayerProvider>
          <div data-site-page>
            <SiteHeader />
            <main>{children}</main>
            <SiteFooter />
          </div>
          <PlayerBar />
        </PlayerProvider>
      </body>
    </html>
  );
}
