import type { Metadata } from "next";
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
} from "next/font/google";
import Link from "next/link";

import { THEME_SCRIPT } from "@/lib/theme/theme";

import "./globals.css";

const atkinsonSans = Atkinson_Hyperlegible_Next({
  variable: "--font-sans",
  subsets: ["latin"],
  adjustFontFallback: false,
});

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "404",
};

export default function GlobalNotFound() {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${atkinsonSans.variable} ${atkinsonMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <main className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col justify-center gap-4 px-4 py-16">
          <h1 className="text-3xl font-bold tracking-tight">
            Página no encontrada
          </h1>
          <p lang="en" className="text-muted-foreground">
            Page not found.
          </p>
          <div>
            <Link
              href="/"
              prefetch={false}
              className="inline-flex min-h-9 items-center font-medium text-primary underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Ir al inicio
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
