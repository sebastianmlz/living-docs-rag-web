import { notFound } from "next/navigation";

import { AskPanel } from "@/components/ask/ask-panel";
import { CompactHeader } from "@/components/ask/compact-header";
import { Welcome } from "@/components/home/welcome";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { hasLocale } from "@/lib/i18n/locales";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  const dict = getDictionary(lang);

  return (
    <main className="flex flex-1 flex-col px-4 sm:px-6">
      <div className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col xl:max-w-[calc(68ch+21rem)]">
        <AskPanel
          texts={dict.ask}
          lang={lang}
          welcome={<Welcome dict={dict} />}
          compactHeader={<CompactHeader dict={dict} />}
        />
      </div>
    </main>
  );
}
