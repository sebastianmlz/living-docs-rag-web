import type { Metadata } from "next";
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
} from "next/font/google";
import { notFound } from "next/navigation";

import { HistoryProvider } from "@/components/history/history-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ThemeScript } from "@/components/theme/theme-script";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import {
  hasLocale,
  LOCALES,
  OPEN_GRAPH_LOCALES,
  SITE_NAME,
  SITE_URL,
} from "@/lib/i18n/locales";

import "../globals.css";

const atkinsonSans = Atkinson_Hyperlegible_Next({
  // globals.css (de shadcn) lee la fuente de --font-sans.
  variable: "--font-sans",
  subsets: ["latin"],
  // Next 16.5 aún no incluye métricas de fallback para Atkinson Next/Mono.
  adjustFontFallback: false,
});

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  adjustFontFallback: false,
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: Pick<LayoutProps<"/[lang]">, "params">): Promise<Metadata> {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  const dict = getDictionary(lang);

  const { title, description } = dict.meta;

  // La imagen sale de opengraph-image.png, en esta carpeta. Es una sola, en inglés: quien arma la vista
  // previa casi nunca manda un idioma, y sin idioma la página responde en inglés.
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    openGraph: {
      type: "website",
      url: "/",
      siteName: SITE_NAME,
      locale: OPEN_GRAPH_LOCALES[lang],
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${atkinsonSans.variable} ${atkinsonMono.variable} h-full antialiased`}
    >
      {/* relative: el encabezado compacto de AskPanel se ubica sobre la fila del encabezado. */}
      <body className="relative min-h-full flex flex-col">
        <ThemeScript />
        <LanguageProvider initialLocale={lang}>
          <HistoryProvider>
            <SiteHeader />
            {children}
            <SiteFooter />
          </HistoryProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
