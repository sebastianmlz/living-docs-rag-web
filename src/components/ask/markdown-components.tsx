"use client";

import {
  type ComponentPropsWithoutRef,
  createContext,
  type ReactNode,
  useContext,
} from "react";
import type { Components, ExtraProps } from "react-markdown";

import { CodeBlock } from "@/components/ui/code-block";
import { safeUrl } from "@/lib/ask/citations";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/locales";
import { codeText, languageOf } from "@/lib/markdown/code";
import { cn } from "@/lib/utils";

import { Citation } from "./citation";

export type MarkdownCopyTexts = Pick<Dictionary["ask"], "copyCode" | "copied"> & {
  lang?: Locale;
};

const MarkdownCopyTextsContext = createContext<MarkdownCopyTexts | null>(null);

export function MarkdownCopyTextsProvider({
  texts,
  children,
}: {
  texts: MarkdownCopyTexts;
  children: ReactNode;
}) {
  return (
    <MarkdownCopyTextsContext value={texts}>
      {children}
    </MarkdownCopyTextsContext>
  );
}

type HeadingProps = Pick<ComponentPropsWithoutRef<"h4">, "children" | "className">;
type PreProps = ComponentPropsWithoutRef<"pre"> & ExtraProps;

const CODE_ACCENT = "#009688";
const H3_CLASS =
  "mt-6 mb-2 text-xl font-semibold leading-[1.3] tracking-[-0.01em] text-foreground";
const SUBHEADING_CLASS =
  "mt-5 mb-1.5 text-base font-semibold leading-[1.4] text-foreground";
const LIST_CLASS =
  "my-3.5 space-y-1.5 pl-5 marker:text-muted-foreground [&_ol]:my-1.5 [&_ul]:my-1.5";
const LINK_CLASS =
  "rounded-[2px] text-primary underline decoration-1 underline-offset-[0.2em] transition-[text-decoration-thickness] duration-[var(--duration-fast)] hover:decoration-2";
const INLINE_CODE_CLASS =
  "rounded-[4px] bg-muted px-[0.25em] py-[0.0625em] font-mono text-[0.9375em] text-foreground";
const CELL_CLASS = "border border-border px-3 py-2 text-foreground";

function DeepHeading({ children, className }: HeadingProps) {
  return <h6 className={cn(SUBHEADING_CLASS, className)}>{children}</h6>;
}

function renderCodePre(
  { node, children, className }: PreProps,
  texts: MarkdownCopyTexts | null,
) {
  const codeNode = node?.children.find(
    (child) => child.type === "element" && child.tagName === "code",
  );
  if (!codeNode || codeNode.type !== "element") {
    return <pre className={className}>{children}</pre>;
  }
  const rawClassName = codeNode.properties?.className;
  const codeClassName =
    typeof rawClassName === "string" || Array.isArray(rawClassName)
      ? rawClassName
      : undefined;

  return (
    <CodeBlock
      data-testid="code-block"
      code={codeText(codeNode)}
      language={languageOf(codeClassName)}
      accent={CODE_ACCENT}
      mode="auto"
      copyLabel={texts?.copyCode}
      copiedLabel={texts?.copied}
      copyLang={texts?.lang}
      className={cn("my-4", className)}
    />
  );
}

// Lee los textos por contexto para mantener estable el componente y no remontar CodeBlock al cambiar de idioma.
function CodePre(props: PreProps) {
  const texts = useContext(MarkdownCopyTextsContext);
  return renderCodePre(props, texts);
}

export const markdownComponents: Components = {
  // Los títulos del markdown se corren dos niveles para quedar debajo del <h2> de la pregunta.
  h1: ({ children, className }) => (
    <h3 className={cn(H3_CLASS, className)}>{children}</h3>
  ),
  h2: ({ children, className }) => (
    <h4 className={cn(SUBHEADING_CLASS, className)}>{children}</h4>
  ),
  h3: ({ children, className }) => (
    <h5 className={cn(SUBHEADING_CLASS, className)}>{children}</h5>
  ),
  h4: DeepHeading,
  h5: DeepHeading,
  h6: DeepHeading,
  p: ({ children, className }) => (
    <p className={cn("my-3.5 leading-[1.6]", className)}>{children}</p>
  ),
  sup: ({ node, children }) => {
    const { dataCitation, dataCitationKey } = node?.properties ?? {};
    if (typeof dataCitation !== "string") return <sup>{children}</sup>;
    return (
      <Citation id={Number(dataCitation)} occurrence={Number(dataCitationKey)} />
    );
  },
  strong: ({ children, className }) => (
    <strong className={cn("font-semibold text-foreground", className)}>
      {children}
    </strong>
  ),
  ul: ({ children, className }) => (
    <ul className={cn("list-disc", LIST_CLASS, className)}>{children}</ul>
  ),
  ol: ({ children, className, start }) => (
    <ol start={start} className={cn("list-decimal", LIST_CLASS, className)}>
      {children}
    </ol>
  ),
  li: ({ children, className }) => (
    <li className={cn("leading-[1.6] [&>p]:my-1.5", className)}>{children}</li>
  ),
  blockquote: ({ children, className }) => (
    <blockquote
      className={cn(
        "my-4 border-l-[3px] border-border pl-4 text-muted-foreground [&>p]:my-2",
        className,
      )}
    >
      {children}
    </blockquote>
  ),
  hr: ({ className }) => (
    <hr className={cn("my-6 border-0 border-t border-border", className)} />
  ),
  // Solo enlaza páginas web (http/https); cualquier otro destino queda como texto.
  a: ({ href, title, children, className }) => {
    const safeHref = href ? safeUrl(href) : null;
    if (!safeHref) return <>{children}</>;
    return (
      <a
        href={safeHref}
        title={title}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(LINK_CLASS, className)}
      >
        {children}
      </a>
    );
  },
  // No carga imágenes externas; solo muestra su texto alternativo.
  img: ({ alt }) =>
    alt ? <span className="text-muted-foreground">{alt}</span> : null,
  code: ({ children, className }) => (
    <code className={cn(INLINE_CODE_CLASS, className)}>{children}</code>
  ),
  table: ({ children, className }) => (
    <div className="my-4 overflow-x-auto">
      <table
        className={cn(
          "w-full border-collapse border border-border text-sm leading-[1.5]",
          className,
        )}
      >
        {children}
      </table>
    </div>
  ),
  thead: ({ children, className }) => (
    <thead className={cn("bg-muted", className)}>{children}</thead>
  ),
  th: ({ children, className, style, scope }) => (
    <th
      scope={scope ?? "col"}
      style={style}
      className={cn(CELL_CLASS, "text-left font-semibold", className)}
    >
      {children}
    </th>
  ),
  td: ({ children, className, style }) => (
    <td style={style} className={cn(CELL_CLASS, "align-top", className)}>
      {children}
    </td>
  ),
  pre: CodePre,
};

export function createMarkdownComponents(texts: MarkdownCopyTexts): Components {
  return {
    ...markdownComponents,
    pre: (props) => renderCodePre(props, texts),
  };
}
