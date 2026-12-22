"use client";

import type { ComponentProps } from "react";

import { useLanguage } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";

type HomeLinkProps = Omit<ComponentProps<"a">, "href" | "aria-label"> & {
  /** El texto visible del link: su nombre accesible empieza con él. */
  name: string;
};

// Un `<a>` y no `Link`: la pregunta en pantalla vive en el estado de la misma ruta (`/`), así que solo
// una carga nueva vuelve a la portada.
export function HomeLink({ name, className, ...props }: HomeLinkProps) {
  const { dict } = useLanguage();

  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages -- ver arriba: hace falta la carga nueva
    <a
      href="/"
      aria-label={`${name}, ${dict.header.home}`}
      className={cn(
        "focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    />
  );
}
