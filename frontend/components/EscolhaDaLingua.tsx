"use client";
// Nas Preferências: a língua da interface. Cada opção aparece no próprio nome
// ("Português", "English"), para quem não lê a língua atual achar a sua. A escolha
// fica num cookie (lib/lingua.ts) e a página recarrega inteira: o que já veio da
// API (as opções, os avisos) volta na língua nova.

import { useLocale, useTranslations } from "next-intl";

import { escolherLingua, LINGUAS, type Lingua } from "@/lib/lingua";

const NOMES: Record<Lingua, { nome: string; lang: string }> = {
  pt: { nome: "Português", lang: "pt-BR" },
  en: { nome: "English", lang: "en" },
};

export function EscolhaDaLingua() {
  const t = useTranslations("Lingua");
  const atual = useLocale();

  function escolher(nova: Lingua) {
    if (nova === atual) return;
    escolherLingua(nova);
    window.location.reload();
  }

  return (
    <section aria-labelledby="lingua" className="px-4 pt-6">
      <h2 id="lingua" className="border-b border-borda pb-2 text-sm font-semibold">
        {t("titulo")}
      </h2>
      <p id="lingua-texto" className="mt-3 max-w-[56ch] text-sm text-tinta-suave">
        {t("texto")}
      </p>
      <div
        role="radiogroup"
        aria-labelledby="lingua"
        aria-describedby="lingua-texto"
        className="mt-3 inline-flex rounded-full border border-borda p-1"
      >
        {LINGUAS.map((l) => (
          <label
            key={l}
            lang={NOMES[l].lang}
            className={`relative inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-destaque ${
              atual === l ? "bg-tinta font-semibold text-papel" : "text-tinta-suave hover:text-tinta"
            }`}
          >
            <input
              type="radio"
              name="lingua"
              value={l}
              checked={atual === l}
              onChange={() => escolher(l)}
              className="sr-only"
            />
            {NOMES[l].nome}
          </label>
        ))}
      </div>
    </section>
  );
}
