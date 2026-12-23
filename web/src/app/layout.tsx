import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { SessionProvider, SessionSwitch } from "@/components/session";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PREVIEW } from "@/config/preview";
import { siteDescription, siteTitle } from "@/config/institution";
import { currentUser, getClub, notifications } from "@/mocks/data";
import "./globals.css";

const heading = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

const body = Figtree({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: siteTitle,
    template: "%s · Toplulukça",
  },
  description: siteDescription,
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Toplulukça",
    title: siteTitle,
    description: "Topluluğunu bul, başvur, etkinliklere kayıt ol.",
  },
};

// Bildirimler topluluk bilgisiyle sunucuda birleştirilir; istemciye yalnızca gereken alanlar gider.
const headerNotifications = notifications.map((n) => {
  const { initials, tint } = getClub(n.club)!;
  return { ...n, club: { initials, tint } };
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${heading.variable} ${body.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#icerik"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-on-accent"
        >
          İçeriğe atla
        </a>
        {/* Örnek kişi yalnızca tasarım incelemesinde tarayıcıya gider */}
        <SessionProvider previewUser={PREVIEW ? currentUser : undefined}>
          <SiteHeader notifications={headerNotifications} />
          <div id="icerik" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </div>
          <SiteFooter />
          <SessionSwitch />
        </SessionProvider>
      </body>
    </html>
  );
}
