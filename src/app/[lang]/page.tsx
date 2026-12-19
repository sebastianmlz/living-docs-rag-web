import { notFound } from "next/navigation";

import { HomeContent } from "@/components/home/home-content";
import { hasLocale } from "@/lib/i18n/locales";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col px-4 sm:px-6">
      <div className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col xl:max-w-[calc(68ch+21rem)]">
        <HomeContent />
      </div>
    </main>
  );
}
