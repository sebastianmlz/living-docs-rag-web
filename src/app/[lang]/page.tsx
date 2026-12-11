import { notFound } from "next/navigation";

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
    <main className="flex flex-1 flex-col px-4 pt-[clamp(3.5rem,18svh,10.5rem)] pb-16 sm:px-6">
      <div className="mx-auto w-full max-w-[68ch] xl:max-w-[calc(68ch+21rem)]">
        <Welcome dict={dict} />
      </div>
    </main>
  );
}
