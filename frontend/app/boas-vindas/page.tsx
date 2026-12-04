"use client";
// Onboarding depois do cadastro, em passos, todos opcionais: (1) que poesia você
// gosta (escolas e formas), (2) de onde você é (país e, no Brasil, estado), e
// depois a grade de quem seguir (/boas-vindas/quem-seguir). O onboarding é em
// tela cheia (components/TelaDeBoasVindas.tsx), sem a navegação do site.
// "continuar" salva as preferências (PUT /preferencias) e segue; "pular" segue sem
// salvar o passo; "voltar" volta ao passo anterior sem perder o que foi marcado
// (?passo=regiao abre direto na região, pelo "voltar" da grade). Também serve para
// ajustar as preferências depois, com ?voltar=<página>: em /preferencias (a mesma
// página, dentro do layout do site), por "Preferências" no menu da conta (os dois
// passos) ou pelo link da /sugestoes (só os gostos, com ?so=gostos); e em
// /boas-vindas?so=gostos, em tela cheia, pelo link da grade do onboarding. Nesse modo nada é salvo até o "salvar" do último passo ("continuar"
// só avança), "pular" vira "cancelar" (descarta tudo e usa o voltar do navegador,
// ou vai ao perfil se a página foi aberta direto) e o fim volta para ?voltar=.
// Nas /preferencias, embaixo dos passos, a aparência (EscolhaDoTema: claro,
// escuro ou o do sistema), a língua da interface (EscolhaDaLingua) e o "rever as
// dicas" do livro (ReverAsDicas).

import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { AvisoDeErro } from "@/components/AvisoDeErro";
import { ReverAsDicas } from "@/components/DicasDoLivro";
import { EscolhaComBusca } from "@/components/EscolhaComBusca";
import { EscolhaDaLingua } from "@/components/EscolhaDaLingua";
import { EscolhaDoTema } from "@/components/EscolhaDoTema";
import { EsqueletoDasOpcoes } from "@/components/Esqueleto";
import {
  AberturaDoPasso,
  BOTAO_PRIMARIO,
  BOTAO_SECUNDARIO,
  PassosNoSite,
  TelaDeBoasVindas,
} from "@/components/TelaDeBoasVindas";
import { useSessaoObrigatoria } from "@/hooks/useSessaoObrigatoria";
import {
  abertaDireto,
  alternarNaLista,
  buscarEu,
  buscarOpcoesDePreferencias,
  buscarPreferencias,
  destinoSeguro,
  ehTelaDeBoasVindas,
  mensagemDeFalha,
  nomeDoPais,
  passoInicial,
  passosDasPreferencias,
  QUEM_SEGUIR_NO_ONBOARDING,
  salvarPreferencias,
  temToken,
  type OpcoesDePreferencias,
  type PassoDasPreferencias,
  type Preferencias,
} from "@/lib/api";
import { LOCALE_INTL, linguaDaPagina } from "@/lib/lingua";

const BRASIL = "BR";
const TITULOS = {
  gostos: "tituloGostos",
  regiao: "tituloRegiao",
} as const;

// useSearchParams precisa de Suspense no build estático do Next.
export default function BoasVindasPage() {
  return (
    <Suspense>
      <BoasVindas />
    </Suspense>
  );
}

function BoasVindas() {
  const t = useTranslations("BoasVindas");
  const router = useRouter();
  const params = useSearchParams();
  // /boas-vindas em tela cheia; /preferencias dentro do layout do site.
  const telaCheia = ehTelaDeBoasVindas(usePathname());
  const voltar = params.get("voltar");
  const passos = passosDasPreferencias(params.get("so"));
  // Ajuste depois do cadastro: sem o passo de quem seguir, e o fim volta à página de antes.
  const ajuste = voltar !== null;
  const destino = ajuste ? destinoSeguro(voltar) : QUEM_SEGUIR_NO_ONBOARDING;
  const totalDePassos = ajuste ? passos.length : passos.length + 1;
  const [indice, setIndice] = useState(() => passoInicial(passos, params.get("passo")));
  const passo = passos[indice];
  const [opcoes, setOpcoes] = useState<OpcoesDePreferencias | null>(null);
  const [prefs, setPrefs] = useState<Preferencias>({
    escolas: [],
    formas: [],
    pais: null,
    uf: null,
    mostrar_lugar: true,
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const ultimo = indice === passos.length - 1;
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const primeiraVez = useRef(true);

  useEffect(() => {
    if (!temToken()) return;
    Promise.all([buscarOpcoesDePreferencias(), buscarPreferencias()])
      .then(([o, p]) => {
        setOpcoes(o);
        setPrefs(p);
      })
      .catch((e) => setErro(mensagemDeFalha(e, t("falhaOpcoes"))));
  }, []);
  // Sem token, manda ao login. O nome é só para a saudação do primeiro passo;
  // sem ele, ela fica sem o nome.
  const nome = useSessaoObrigatoria()?.name ?? null;

  // O passo muda na mesma página: leva o foco à nova pergunta (não no primeiro).
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    refTitulo.current?.focus();
    window.scrollTo({ top: 0 });
  }, [indice]);

  function avancar() {
    if (!ultimo) setIndice(indice + 1);
    else router.push(destino);
  }

  function cancelar() {
    const [carregamento] = performance.getEntriesByType("navigation");
    if (!abertaDireto(carregamento?.name)) {
      router.back();
      return;
    }
    buscarEu()
      .then((eu) => router.push(`/u/${encodeURIComponent(eu.username)}`))
      .catch(() => router.push("/"));
  }

  async function continuar() {
    // No ajuste, os passos do meio só guardam o estado na tela; o último salva tudo.
    if (ajuste && !ultimo) {
      avancar();
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      setPrefs(await salvarPreferencias(prefs));
      avancar();
    } catch (e) {
      setErro(mensagemDeFalha(e, t("falhaSalvar")));
    } finally {
      setSalvando(false);
    }
  }

  const textoDoBotao = salvando ? t("salvando") : ajuste && ultimo ? t("salvar") : t("continuar");

  const Moldura = telaCheia ? TelaDeBoasVindas : PassosNoSite;

  return (
    <>
      <Moldura
        passo={indice + 1}
        total={totalDePassos}
        acoes={
          <>
            {indice > 0 ? (
              <button type="button" onClick={() => setIndice(indice - 1)} className={`${BOTAO_SECUNDARIO} -ml-4`}>
                {t("voltar")}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-1 sm:gap-3">
              <button type="button" onClick={ajuste ? cancelar : avancar} className={BOTAO_SECUNDARIO}>
                {ajuste ? t("cancelar") : t("pular")}
              </button>
              <button type="button" onClick={continuar} disabled={!opcoes || salvando} className={BOTAO_PRIMARIO}>
                {textoDoBotao}
              </button>
            </div>
          </>
        }
      >
        <title>{ajuste ? t("tituloPreferencias") : t("tituloBoasVindas")}</title>
        <AberturaDoPasso titulo={t(TITULOS[passo])} refTitulo={refTitulo} compacta={!telaCheia}>
          {abertura(passo, ajuste, nome, t)}
        </AberturaDoPasso>

        {!opcoes && !erro && <EsqueletoDasOpcoes passo={passo} />}

        {opcoes && passo === "gostos" && (
          <div className="space-y-10">
            <Chips
              titulo={t("escolas")}
              opcoes={opcoes.escolas}
              marcadas={prefs.escolas}
              aoAlternar={(c) => setPrefs({ ...prefs, escolas: alternarNaLista(prefs.escolas, c) })}
            />
            <Chips
              titulo={t("formas")}
              opcoes={opcoes.formas_com_rotulo}
              marcadas={prefs.formas}
              aoAlternar={(c) => setPrefs({ ...prefs, formas: alternarNaLista(prefs.formas, c) })}
            />
          </div>
        )}

        {opcoes && passo === "regiao" && <Regiao opcoes={opcoes} prefs={prefs} aoMudar={setPrefs} />}

        {erro && (
          <AvisoDeErro className="mt-8" role="alert">
            {erro}
          </AvisoDeErro>
        )}
      </Moldura>
      {!telaCheia && (
        <>
          <EscolhaDoTema />
          <EscolhaDaLingua />
          <ReverAsDicas />
        </>
      )}
    </>
  );
}

// O texto sob a pergunta: no cadastro, a saudação (no primeiro passo) e o porquê;
// nas preferências, o aviso de que nada muda até salvar.
function abertura(
  passo: PassoDasPreferencias,
  ajuste: boolean,
  nome: string | null,
  t: ReturnType<typeof useTranslations<"BoasVindas">>,
): string {
  if (ajuste) return t("aberturaAjuste");
  if (passo === "regiao") return t("aberturaRegiao");
  const saudacao = nome ? t("saudacaoNome", { nome }) : t("saudacao");
  return t("aberturaGostos", { saudacao });
}

function Chips({
  titulo,
  opcoes,
  marcadas,
  aoAlternar,
}: {
  titulo: string;
  opcoes: { codigo: string; rotulo: string }[];
  marcadas: string[];
  aoAlternar: (codigo: string) => void;
}) {
  const t = useTranslations("BoasVindas");
  return (
    <fieldset>
      <legend className="mb-3 flex w-full items-baseline gap-1.5 border-b border-borda pb-2 text-sm font-semibold">
        {titulo}
        {marcadas.length > 0 && (
          <span className="font-normal text-tinta-suave tabular-nums">
            {t("marcadas", { n: marcadas.length })}
          </span>
        )}
      </legend>
      <ul className="flex flex-wrap gap-2">
        {opcoes.map(({ codigo, rotulo }) => {
          const marcada = marcadas.includes(codigo);
          return (
            <li key={codigo}>
              <button
                type="button"
                aria-pressed={marcada}
                onClick={() => aoAlternar(codigo)}
                className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm transition-colors duration-150 ${
                  marcada
                    ? "border-destaque bg-destaque/10 font-semibold text-destaque"
                    : "border-borda text-tinta hover:border-destaque"
                }`}
              >
                {rotulo}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function Regiao({
  opcoes,
  prefs,
  aoMudar,
}: {
  opcoes: OpcoesDePreferencias;
  prefs: Preferencias;
  aoMudar: (p: Preferencias) => void;
}) {
  const t = useTranslations("BoasVindas");
  // Brasil primeiro; o resto em ordem alfabética do nome em português.
  const paises = opcoes.paises
    .filter((c) => c !== BRASIL)
    .map((codigo) => ({ valor: codigo, rotulo: nomeDoPais(codigo) }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, LOCALE_INTL[linguaDaPagina()]));
  const naoDizer = { valor: null, rotulo: t("naoDizer") };

  return (
    <div className="space-y-6">
      <EscolhaComBusca
        rotulo={t("pais")}
        singular={t("pais")}
        plural={t("paises")}
        opcoes={[naoDizer, { valor: BRASIL, rotulo: nomeDoPais(BRASIL) }, ...paises]}
        valor={prefs.pais}
        aoEscolher={(pais) => aoMudar({ ...prefs, pais, uf: pais === BRASIL ? prefs.uf : null })}
      />
      {prefs.pais === BRASIL && (
        <EscolhaComBusca
          rotulo={t("estado")}
          singular={t("estado")}
          plural={t("estados")}
          opcoes={[naoDizer, ...opcoes.ufs.map(({ codigo, rotulo }) => ({ valor: codigo, rotulo }))]}
          valor={prefs.uf}
          aoEscolher={(uf) => aoMudar({ ...prefs, uf })}
        />
      )}
      {/* Os gostos são públicos no perfil; o lugar pode ficar só para a pessoa. */}
      {prefs.pais && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={prefs.mostrar_lugar}
            onChange={(e) => aoMudar({ ...prefs, mostrar_lugar: e.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-destaque)]"
          />
          <span>
            <span className="font-semibold">{t("mostrarLugar")}</span>
            <span className="block text-tinta-suave">
              {t("mostrarLugarTexto")}
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
