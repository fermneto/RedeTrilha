"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";

import { CabecalhoPagina } from "@/components/CabecalhoPagina";
import { CadernoFolhas } from "@/components/CadernoFolhas";
import { MARGEM_DA_PAGINA } from "@/components/CadernoPoema";
import { Compositor, type PoemaEmAndamento } from "@/components/Compositor";
import { ConfirmacaoDaTroca } from "@/components/ConfirmacaoDaTroca";
import { FormatoDeEscrita, type Formato } from "@/components/FormatoDeEscrita";
import { useLoginObrigatorio } from "@/hooks/useSessaoObrigatoria";
import { criarRascunho, editarRascunho, textoDaCitacaoDeVersos } from "@/lib/api";
import { guardarPoemaParaRenga, temPoema } from "@/lib/trocaDeFormato";

// useSearchParams precisa de Suspense no build estático do Next.
export default function EscreverPage() {
  return (
    <Suspense>
      <Escrever />
    </Suspense>
  );
}

function Escrever() {
  const t = useTranslations("Escrever");
  const router = useRouter();
  const params = useSearchParams();
  const citarId = idDoParametro(params.get("citar"));
  // /escrever?citar_renga=5: a citação de uma renga (#171).
  const citarRengaId = citarId === null ? idDoParametro(params.get("citar_renga")) : null;
  const citando = citarId !== null || citarRengaId !== null;
  // "citar estes versos", na página do poema ou da renga: os versos vêm no parâmetro `versos`.
  const versos = citando ? params.get("versos") : null;
  // /escrever?rascunho=3 abre o rascunho no compositor (vindo da aba Rascunhos do perfil).
  const rascunhoId = citando ? null : idDoParametro(params.get("rascunho"));
  // Rascunho de citação: o compositor avisa ao carregar, e o título vira "Citar poema".
  const [rascunhoDeCitacao, setRascunhoDeCitacao] = useState(false);

  useLoginObrigatorio();

  // O seletor Poema · Renga · Antologia só num poema novo: citação e rascunho já
  // têm formato.
  const poemaNovo = !citando && rascunhoId === null;
  // O poema em andamento (o compositor conta a cada mudança) e a pergunta da antologia.
  const poema = useRef<PoemaEmAndamento | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const linkDaAntologia = useRef<HTMLAnchorElement | null>(null);

  // Sem poema, troca direto. Com poema: a renga leva o poema (corpo e título) pelo
  // sessionStorage; a antologia pergunta antes o que fazer com ele (decisão 17).
  function aoEscolher(formato: Formato, e: React.MouseEvent<HTMLAnchorElement>) {
    const atual = poema.current;
    if (!atual || !temPoema(atual.dados.texto)) return;
    if (formato === "renga") {
      guardarPoemaParaRenga({ titulo: atual.dados.titulo ?? "", texto: atual.dados.texto });
      return;
    }
    e.preventDefault();
    linkDaAntologia.current = e.currentTarget;
    setPerguntando(true);
  }

  async function salvarEIrParaAntologia() {
    const atual = poema.current;
    if (atual) {
      if (atual.rascunhoId === null) await criarRascunho(atual.dados);
      else await editarRascunho(atual.rascunhoId, atual.dados);
    }
    router.replace("/antologias/nova");
  }

  function continuarEscrevendo(comTeclado: boolean) {
    setPerguntando(false);
    if (comTeclado) requestAnimationFrame(() => linkDaAntologia.current?.focus());
  }

  const titulo =
    citarRengaId !== null ? t("citarRenga") : citarId === null && !rascunhoDeCitacao ? t("escrever") : t("citarPoema");
  // Na página dupla, a escrita (com a oficina) na esquerda e a ficha (forma, publicar)
  // na direita; no celular, as duas numa página só, para publicar sem virar.
  return (
    <Compositor
      key={
        citarId ??
        (citarRengaId !== null ? `renga-${citarRengaId}` : rascunhoId !== null ? `rascunho-${rascunhoId}` : "novo")
      }
      citarId={citarId}
      citarRengaId={citarRengaId}
      textoInicial={versos ? textoDaCitacaoDeVersos(versos) : undefined}
      rascunhoId={rascunhoId}
      aoAbrirCitacao={() => setRascunhoDeCitacao(true)}
      aoMudar={(p) => {
        poema.current = p;
      }}
      dispor={({ escrita, ficha }) => (
        <CadernoFolhas
          abrirComoNova
          folhas={[
            {
              chave: "escrever",
              rotulo: titulo,
              juntarNoCelular: true,
              esquerda: (
                <div className="px-(--recuo-da-folha) pb-4">
                  <CabecalhoPagina titulo={titulo} voltar />
                  {poemaNovo && (
                    <FormatoDeEscrita atual="poema" aoEscolher={aoEscolher}>
                      {perguntando && (
                        <ConfirmacaoDaTroca
                          aoSalvar={salvarEIrParaAntologia}
                          aoDescartar={() => router.replace("/antologias/nova")}
                          aoContinuar={continuarEscrevendo}
                        />
                      )}
                    </FormatoDeEscrita>
                  )}
                  <div className="px-4 py-5">{escrita}</div>
                </div>
              ),
              direita: <div className={MARGEM_DA_PAGINA}>{ficha}</div>,
            },
          ]}
        />
      )}
    />
  );
}

function idDoParametro(valor: string | null): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}
