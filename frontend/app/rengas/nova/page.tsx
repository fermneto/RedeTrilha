"use client";
// Nova renga: título, a primeira estrofe e as configurações (modo, limite de
// estrofes e, no modo convidados, os usernames de quem pode escrever). Chega-se
// pelo seletor de formato do compositor (FormatoDeEscrita), no "Escrever"; se a
// pessoa já tinha começado um poema, ele chega como a 1ª estrofe e o título dele
// como o da renga, os dois editáveis (lib/trocaDeFormato.ts).

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { AvisoDeErro } from "@/components/AvisoDeErro";
import { CabecalhoPagina } from "@/components/CabecalhoPagina";
import { EditorDePoema } from "@/components/EditorDePoema";
import { FormatoDeEscrita } from "@/components/FormatoDeEscrita";
import { useLoginObrigatorio } from "@/hooks/useSessaoObrigatoria";
import { criarRenga, ErroDaApi, lerUsernames, mensagemDeFalha, type ModoDaRenga } from "@/lib/api";
import { LIMITES } from "@/lib/vocabulario";
import { lerPoemaParaRenga } from "@/lib/trocaDeFormato";

const MODOS = [
  { valor: "aberta", rotulo: "aberta", explicacao: "abertaExp" },
  { valor: "convidados", rotulo: "convidados", explicacao: "convidadosExp" },
] as const satisfies readonly { valor: ModoDaRenga; rotulo: string; explicacao: string }[];

const campo =
  "w-full rounded-xl border border-borda bg-papel px-3 py-2 text-tinta transition-colors duration-150 focus:border-destaque focus:ring-2 focus:ring-destaque/25 focus:outline-none";

export default function NovaRengaPage() {
  const te = useTranslations("Escrever");
  const t = useTranslations("NovaRenga");
  const router = useRouter();
  const [titulo, setTitulo] = useState("");
  const [estrofe, setEstrofe] = useState("");
  const [modo, setModo] = useState<ModoDaRenga>("aberta");
  const [limite, setLimite] = useState(LIMITES.renga_limite_padrao);
  const [convidados, setConvidados] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const id = useId();

  useLoginObrigatorio();

  // O poema trazido do compositor, lido uma vez (e apagado) ao abrir a página.
  useEffect(() => {
    const poema = lerPoemaParaRenga();
    if (!poema) return;
    setEstrofe(poema.estrofe);
    if (poema.titulo) setTitulo(poema.titulo);
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const faltando: Record<string, string> = {};
    if (!titulo.trim()) faltando.titulo = t("precisaTitulo");
    if (!estrofe.trim()) faltando.primeira_estrofe = t("estrofeVazia");
    if (Object.keys(faltando).length > 0) {
      setCampos(faltando);
      return;
    }
    setEnviando(true);
    setErro(null);
    setCampos({});
    try {
      // A estrofe vai como foi escrita: quebras e recuos fazem parte do poema.
      const renga = await criarRenga({
        titulo,
        primeira_estrofe: estrofe,
        modo,
        limite,
        convidados: modo === "convidados" ? lerUsernames(convidados) : [],
      });
      router.push(`/rengas/${renga.id}`);
    } catch (err) {
      if (err instanceof ErroDaApi && Object.keys(err.campos).length > 0) setCampos(err.campos);
      else setErro(mensagemDeFalha(err, t("falha")));
      setEnviando(false);
    }
  }

  return (
    <div>
      <CabecalhoPagina titulo={te("escrever")} voltar />
      <FormatoDeEscrita atual="renga" />
      <form onSubmit={enviar} noValidate className="space-y-6 px-4 py-5">
        <div>
          <label htmlFor={`${id}-titulo`} className="block text-sm font-semibold">
            {t("titulo")}
          </label>
          <input
            id={`${id}-titulo`}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            maxLength={LIMITES.renga_titulo_max}
            placeholder={t("tituloPlaceholder")}
            aria-invalid={Boolean(campos.titulo)}
            aria-describedby={campos.titulo ? `${id}-titulo-erro` : undefined}
            className={`${campo} poema-titulo mt-1.5`}
          />
          {campos.titulo && (
            <span id={`${id}-titulo-erro`} className="mt-1 block text-xs text-destaque">
              {campos.titulo}
            </span>
          )}
        </div>

        <div>
          <EditorDePoema
            valor={estrofe}
            aoMudar={setEstrofe}
            rotulo={<span className="font-semibold">{t("primeira")}</span>}
            idRotulo={`${id}-estrofe`}
            idAjuda={campos.primeira_estrofe ? `${id}-estrofe-ajuda ${id}-estrofe-erro` : `${id}-estrofe-ajuda`}
            invalido={Boolean(campos.primeira_estrofe)}
            linhas={6}
            classe={campo}
          />
          <span id={`${id}-estrofe-ajuda`} className="mt-1 block text-xs text-tinta-suave">
            {t("ajuda")}
          </span>
          {campos.primeira_estrofe && (
            <span id={`${id}-estrofe-erro`} className="mt-1 block text-xs text-destaque">
              {campos.primeira_estrofe}
            </span>
          )}
        </div>

        <fieldset className="text-sm" aria-describedby={`${id}-modo`}>
          <legend className="font-semibold">{t("quemEscreve")}</legend>
          <div className="mt-1">
            {MODOS.map((m) => (
              <label key={m.valor} className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
                <input
                  type="radio"
                  name="modo"
                  value={m.valor}
                  checked={modo === m.valor}
                  onChange={() => setModo(m.valor)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-destaque)]"
                />
                <span>
                  <span className="block">{t(m.rotulo)}</span>
                  <span className="block text-tinta-suave">{t(m.explicacao)}</span>
                </span>
              </label>
            ))}
          </div>
          <p id={`${id}-modo`} className="mt-1 text-xs text-tinta-suave">
            {t("nuncaSeguidas")}
          </p>
        </fieldset>

        {modo === "convidados" && (
          <div>
            <label htmlFor={`${id}-convidados`} className="block text-sm font-semibold">
              {t("convidadosRotulo")}
            </label>
            <input
              id={`${id}-convidados`}
              value={convidados}
              onChange={(e) => setConvidados(e.target.value)}
              placeholder="@marina_letras, @caio_eng"
              aria-describedby={`${id}-convidados-ajuda`}
              className={`${campo} mt-1.5`}
            />
            <span id={`${id}-convidados-ajuda`} className="mt-1 block text-xs text-tinta-suave">
              {t("convidadosAjuda")}
            </span>
          </div>
        )}

        <div>
          <label htmlFor={`${id}-limite`} className="block text-sm font-semibold">
            {t("limite")}
          </label>
          <input
            id={`${id}-limite`}
            type="number"
            inputMode="numeric"
            min={LIMITES.renga_limite_min}
            max={LIMITES.renga_limite_max}
            value={limite}
            onChange={(e) => setLimite(Number(e.target.value))}
            aria-invalid={Boolean(campos.limite)}
            aria-describedby={`${id}-limite-ajuda`}
            className={`${campo} mt-1.5 block max-w-28 tabular-nums`}
          />
          <span
            id={`${id}-limite-ajuda`}
            className={`mt-1 block text-xs ${campos.limite ? "text-destaque" : "text-tinta-suave"}`}
          >
            {campos.limite ??
              t("limiteAjuda", { min: LIMITES.renga_limite_min, max: LIMITES.renga_limite_max })}
          </span>
        </div>

        {erro && (
          <AvisoDeErro role="alert">
            {erro}
          </AvisoDeErro>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="min-h-11 cursor-pointer rounded-full bg-destaque px-5 text-sm font-bold text-papel transition-[filter] duration-150 hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
        >
          {enviando ? t("criando") : t("comecar")}
        </button>
      </form>
    </div>
  );
}
