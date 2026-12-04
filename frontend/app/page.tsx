"use client";
// Início como um caderno: cada poema do feed é uma folha. Na página da esquerda,
// o poema; na da direita, as ações e os comentários dele. Passar a página traz o
// próximo poema, e perto do fim do que já veio, a próxima página do feed (por
// cursor, 20 itens por vez). Dois feeds, como antes: "Para você" (a rede inteira,
// o padrão, para o caderno nunca começar vazio) e "Seguindo" (quem você segue e
// os seus); a troca fica no alto da página da esquerda.
//
// Como no X, o feed não acaba: quando o Para você não tem mais nada inédito, uma
// folha avisa ("você está em dia") e ele segue com consagrados e os mais
// curtidos; no Seguindo, quando acaba o que é de quem você segue, uma folha
// avisa e o caderno segue com o Para você.
//
// Como no X, a leitura continua de onde parou (lib/sessaoDoFeed.ts): trocar de
// aba, ir a outra página e voltar, seguir alguém ou recarregar reabre cada aba na
// mesma folha, com o que já tinha carregado. Um poema visto numa aba não aparece
// na outra, menos os seus, que estão sempre no Seguindo. Recomeça do topo só
// tocando em Início estando no Início.

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { CadernoFolhas, type Folha } from "@/components/CadernoFolhas";
import { folhaDoItem, MARGEM_DA_PAGINA } from "@/components/CadernoPoema";
import { EsqueletoDePoema } from "@/components/Esqueleto";
import { useFeedPorCursor } from "@/hooks/useFeedPorCursor";
import { useSessaoObrigatoria } from "@/hooks/useSessaoObrigatoria";
import { buscarFeed, buscarParaVoce, type FeedPage } from "@/lib/api";
import { EVENTO_FEED_RECOMECOU, guardarSessao, sessaoAtual, type Aba } from "@/lib/sessaoDoFeed";

const POR_PAGINA = 20;
// A próxima página do feed é pedida quando faltam estas folhas para o fim.
const FOLHAS_DE_FOLGA = 3;

const FEEDS: readonly { valor: Aba; rotulo: "paraVoce" | "seguindo" }[] = [
  { valor: "para-voce", rotulo: "paraVoce" },
  { valor: "seguindo", rotulo: "seguindo" },
];

const link = (href: string) => function LinkDoTexto(c: React.ReactNode) {
  return (
    <Link href={href} className="underline">
      {c}
    </Link>
  );
};

const BUSCAR: Record<Aba, (cursor: string | null) => Promise<FeedPage>> = {
  "para-voce": (cursor) => buscarParaVoce(cursor, POR_PAGINA),
  seguindo: (cursor) => buscarFeed(cursor, POR_PAGINA),
};

const nadaAssinar = () => () => {};

export default function FeedPage() {
  // A sessão do feed mora no navegador (sessionStorage): no servidor e na
  // hidratação, só o esqueleto; depois, o caderno de onde a pessoa parou.
  const noNavegador = useSyncExternalStore(
    nadaAssinar,
    () => true,
    () => false,
  );
  return noNavegador ? <Inicio /> : <div className={MARGEM_DA_PAGINA}><EsqueletoDePoema inteiro /></div>;
}

function Inicio() {
  const [feed, setFeed] = useState<Aba>(() => sessaoAtual().aba);
  const euId = useSessaoObrigatoria()?.id ?? null;
  // Muda quando a pessoa pede o feed do topo (Início no Início): recomeça as duas abas.
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    const aoRecomecar = () => {
      setFeed(sessaoAtual().aba);
      setVersao((v) => v + 1);
    };
    window.addEventListener(EVENTO_FEED_RECOMECOU, aoRecomecar);
    return () => window.removeEventListener(EVENTO_FEED_RECOMECOU, aoRecomecar);
  }, []);

  function trocar(aba: Aba) {
    setFeed(aba);
    guardarSessao((sessao) => ({ ...sessao, aba }));
  }

  const topo = <TrocaDeFeed atual={feed} aoMudar={trocar} />;
  return (
    <Caderno
      key={`${feed}-${versao}`}
      aba={feed}
      euId={euId}
      topo={topo}
      vazio={feed === "para-voce" ? <VazioDaRede /> : <VazioDoSeguindo />}
    />
  );
}

function Caderno({
  aba,
  euId,
  topo,
  vazio,
}: {
  aba: Aba;
  euId: number | null;
  topo: React.ReactNode;
  vazio: React.ReactNode;
}) {
  const t = useTranslations("Feed");
  const { itens, avisoEm, fim, erro, posicao, aoMudar, tentarDeNovo } = useFeedPorCursor(
    aba,
    BUSCAR[aba],
    FOLHAS_DE_FOLGA,
    euId,
  );

  // O mais curtido da continuação pode repetir: a folha repetida ganha chave própria.
  const vezes = new Map<string, number>();
  const folhas: Folha[] = itens.map((item) => {
    const folha = folhaDoItem(item, euId, topo);
    const n = vezes.get(folha.chave) ?? 0;
    vezes.set(folha.chave, n + 1);
    return n === 0 ? folha : { ...folha, chave: `${folha.chave}-${n}` };
  });
  if (avisoEm !== null && !(fim && itens.length === 0)) {
    const seguindo = aba === "seguindo";
    folhas.splice(avisoEm, 0, {
      chave: seguindo ? "fim-dos-seguidos" : "em-dia",
      rotulo: !seguindo ? t("emDia") : avisoEm === 0 ? t("nadaSeguidos") : t("leuTudo"),
      esquerda: (
        <div className="pb-4">
          {topo}
          <div className={`${MARGEM_DA_PAGINA} text-tinta-suave`}>
            {seguindo ? <FimDosSeguidos nada={avisoEm === 0} /> : <EmDia />}
          </div>
        </div>
      ),
    });
  }
  if (!fim || erro) {
    folhas.push({
      chave: "carregando",
      rotulo: erro ?? t("carregandoProximo"),
      esquerda: (
        <div className="pb-4">
          {topo}
          <div className={MARGEM_DA_PAGINA}>
            {erro ? (
              <div className="text-sm text-destaque">
                <p>{erro}</p>
                <button type="button" onClick={tentarDeNovo} className="mt-1 min-h-11 cursor-pointer underline">
                  {t("tentarDeNovo")}
                </button>
              </div>
            ) : (
              <EsqueletoDePoema inteiro />
            )}
          </div>
        </div>
      ),
    });
  } else if (itens.length === 0) {
    // O feed só acaba com a rede sem poemas.
    folhas.push({
      chave: "vazio",
      rotulo: t("vazio"),
      esquerda: (
        <div className="pb-4">
          {topo}
          <div className={`${MARGEM_DA_PAGINA} text-tinta-suave`}>{vazio}</div>
        </div>
      ),
    });
  }

  return (
    <CadernoFolhas
      folhas={folhas}
      abrirEm={posicao}
      aoMudar={aoMudar}
      anterior={t("anterior")}
      proxima={t("proximo")}
    />
  );
}

// A troca de feed: dois botões de alternar, sem abas (as setas do teclado viram a página).
function TrocaDeFeed({ atual, aoMudar }: { atual: Aba; aoMudar: (feed: Aba) => void }) {
  const t = useTranslations("Feed");
  return (
    <div role="group" aria-label={t("feed")} className="flex gap-5 px-(--margem-da-folha) pt-6 lg:pt-8">
      {FEEDS.map(({ valor, rotulo }) => {
        const ativo = valor === atual;
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoMudar(valor)}
            className={`min-h-11 cursor-pointer border-b-2 text-sm transition-colors duration-150 ${
              ativo ? "border-destaque font-semibold text-tinta" : "border-transparent text-tinta-suave hover:text-tinta"
            }`}
          >
            {t(rotulo)}
          </button>
        );
      })}
    </div>
  );
}

// A folha da virada no Seguindo: acabou o que é de quem a pessoa segue (ou nem
// havia), e o caderno segue com o Para você.
function FimDosSeguidos({ nada }: { nada: boolean }) {
  const t = useTranslations("Feed");
  return (
    <div className="pt-16 text-center">
      <p className="font-serifada text-lg text-tinta italic">
        {nada ? t("nadaSeguidos") : t("leuTudo")}
      </p>
      <p className="mt-2 text-sm">
        {nada ? (
          <>
            {t.rich("encontreOuEscreva", { sugestoes: link("/sugestoes"), escrever: link("/escrever") })}{" "}
          </>
        ) : null}
        {t("passeParaVoce")}
      </p>
    </div>
  );
}

// A folha da virada no Para você: acabou o inédito, e o caderno segue com os
// consagrados e os mais curtidos.
function EmDia() {
  const t = useTranslations("Feed");
  return (
    <div className="pt-16 text-center">
      <p className="font-serifada text-lg text-tinta italic">{t("emDia")}</p>
      <p className="mt-2 text-sm">
        {t("passeConsagrados")}
      </p>
    </div>
  );
}

function VazioDaRede() {
  const t = useTranslations("Feed");
  return (
    <p className="pt-16 text-center">
      {t.rich("vazioRede", { escrever: link("/escrever") })}
    </p>
  );
}

function VazioDoSeguindo() {
  const t = useTranslations("Feed");
  return (
    <p className="pt-16 text-center">
      {t.rich("vazioSeguindo", { escrever: link("/escrever"), sugestoes: link("/sugestoes") })}
    </p>
  );
}
