"use client";
// Cartão de um poeta no Acervo (e nas sugestões de quem seguir). O cartão inteiro leva ao perfil: o link do nome se
// estica sobre ele (after:absolute), e o botão Seguir fica por cima (relative z-10),
// sem um link dentro do outro.

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Avatar } from "@/components/Avatar";
import { NomeAutor } from "@/components/NomeAutor";
import { anosDeVida, seguir, type PoetaDoAcervo } from "@/lib/api";
import { noPlural } from "@/lib/numeros";

type Props = {
  poeta: PoetaDoAcervo;
  // O próprio perfil não tem o botão Seguir.
  proprio: boolean;
  // Nas sugestões: os rótulos das escolas da conta e o aviso de cada seguir/deixar.
  escolas?: string[];
  aoSeguir?: (sigo: boolean) => void;
};

export function CartaoDoAcervo({ poeta: inicial, proprio, escolas = [], aoSeguir }: Props) {
  const [poeta, setPoeta] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(false);
  const vida = anosDeVida(poeta);
  const t = useTranslations("Cartao");

  // Otimista, como no PerfilCabecalho: muda o botão e o contador antes da
  // resposta e volta atrás se falhar.
  async function alternarSeguir() {
    const antes = poeta;
    const novo = !poeta.sigo;
    setPoeta({ ...poeta, sigo: novo, seguidores: poeta.seguidores + (novo ? 1 : -1) });
    setErro(false);
    setEnviando(true);
    try {
      await seguir(poeta.username, novo);
      aoSeguir?.(novo);
    } catch {
      setPoeta(antes);
      setErro(true);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <article className="realce relative flex h-full flex-col gap-3 rounded-2xl border border-borda bg-papel-alto p-4">
      <div className="flex items-start gap-3">
        <Avatar usuario={poeta} tamanho="m" />
        <div className="min-w-0 flex-1">
          <h2 className="flex text-[0.9375rem] leading-snug">
            <NomeAutor
              usuario={poeta}
              className="font-bold after:absolute after:inset-0 after:rounded-2xl after:content-['']"
            />
          </h2>
          <p className="truncate text-sm text-tinta-suave">@{poeta.username}</p>
        </div>
      </div>

      {poeta.consagrado
        ? vida && <p className="text-sm text-tinta-suave tabular-nums">{vida}</p>
        : poeta.bio && <p className="line-clamp-2 text-sm break-words">{poeta.bio}</p>}

      {escolas.length > 0 && (
        <ul aria-label={t("escolas")} className="flex flex-wrap gap-1.5">
          {escolas.map((escola) => (
            <li key={escola} className="rounded-full border border-borda px-2 py-0.5 text-xs text-tinta-suave">
              {escola}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-between gap-3">
        <p className="text-sm text-tinta-suave">
          {erro ? (
            <span className="text-destaque">{t("erro")}</span>
          ) : (
            <>
              <Numero n={poeta.poemas} singular={t("poema")} plural={t("poemas")} /> ·{" "}
              <Numero n={poeta.seguidores} singular={t("seguidor")} plural={t("seguidores")} />
            </>
          )}
        </p>
        {!proprio && (
          <button
            type="button"
            onClick={alternarSeguir}
            disabled={enviando}
            aria-pressed={poeta.sigo}
            aria-label={t("seguirNome", { nome: poeta.name })}
            className={`relative z-10 min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold transition-colors duration-150 disabled:cursor-wait disabled:opacity-60 ${
              poeta.sigo
                ? "border border-borda bg-papel-alto text-tinta hover:border-destaque hover:text-destaque"
                : "bg-tinta text-papel hover:bg-tinta/85"
            }`}
          >
            {poeta.sigo ? t("seguindo") : t("seguir")}
          </button>
        )}
      </div>
    </article>
  );
}

function Numero({ n, singular, plural }: { n: number; singular: string; plural: string }) {
  return (
    <>
      <span className="font-medium text-tinta tabular-nums">{n}</span> {noPlural(n, singular, plural)}
    </>
  );
}
