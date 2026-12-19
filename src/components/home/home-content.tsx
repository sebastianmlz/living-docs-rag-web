"use client";

import { AskPanel } from "@/components/ask/ask-panel";
import { CompactHeader } from "@/components/ask/compact-header";
import { Welcome } from "@/components/home/welcome";
import { useLanguage } from "@/components/i18n/language-provider";

export function HomeContent() {
  const { lang, dict, switching } = useLanguage();

  return (
    <AskPanel
      texts={dict.ask}
      lang={lang}
      switchingLanguage={switching}
      welcome={<Welcome />}
      compactHeader={<CompactHeader />}
    />
  );
}
