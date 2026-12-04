"use client";
// Detalhe da antologia: nome, descrição, dono e os poemas e as rengas (#171)
// numa lista só, na ordem em que foram guardados. O dono edita (inline), apaga
// (com confirmação) e tira poemas e rengas. No livro, a antologia fica na página
// da esquerda e a ficha dela (quem reuniu, quando, quantos poemas, as outras da
// mesma pessoa) na da direita; no celular, a ficha é a página seguinte.

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { AntologiaFormulario } from "@/components/AntologiaFormulario";
import { SeloPrivada } from "@/components/AntologiaLista";
import { ouvirMudancas } from "@/components/AntologiaSeletor";
import { AvisoDeErro } from "@/components/AvisoDeErro";
import { CabecalhoPagina } from "@/components/CabecalhoPagina";
import { CadernoFolhas, useFolhas } from "@/components/CadernoFolhas";
import { ConfirmacaoInline } from "@/components/ConfirmacaoInline";
import { EsqueletoDaPaginaDaAntologia } from "@/components/Esqueleto";
import { FichaDaAntologia } from "@/components/FichaDaAntologia";
import { NomeAutor } from "@/components/NomeAutor";
import { PoemaCard } from "@/components/PoemaCard";
import { RengaCard } from "@/components/RengaCard";
import { useAcaoAssincrona } from "@/hooks/useAcaoAssincrona";
import {
  apagarAntologia,
  buscarAntologia,
  buscarEu,
  editarAntologia,
  ehIdValido,
  ehNaoEncontrado,
  exigirLogin,
  marcarNaAntologia,
  mensagemDeFalha,
  type Alvo,
  type AntologiaDetalhe,
  type Post,
  type RengaDetalhe,
} from "@/lib/api";
import { textoSemMarcas } from "@/lib/marcas";

// A moldura das rotas que não desenham as próprias folhas (components/Caderno.tsx).
const MOLDURA = "flex min-h-full flex-col px-(--recuo-da-folha) pb-6";

// Uma folha do livro: a página da esquerda e, se houver, a da direita.
function Folha({
  rotulo,
  esquerda,
  direita,
}: {
  rotulo: string;
  esquerda: React.ReactNode;
  direita?: React.ReactNode;
}) {
  const t = useTranslations("AntologiaPagina");
  return (
    <CadernoFolhas
      key={rotulo}
      anterior={t("voltar")}
      proxima={t("verFicha")}
      folhas={[
        {
          chave: "antologia",
          rotulo,
          rotuloDaDireita: t("ficha"),
          esquerda: <div className={MOLDURA}>{esquerda}</div>,
          direita,
        },
      ]}
    />
  );
}

export default function AntologiaPage() {
  const t = useTranslations("AntologiaPagina");
  const router = useRouter();
  const id = Number(useParams<{ id: string }>().id);
  const [antologia, setAntologia] = useState<AntologiaDetalhe | null>(null);
  const [meuId, setMeuId] = useState<number | null>(null);
  const [naoExiste, setNaoExiste] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (!exigirLogin(router)) return;
    if (!ehIdValido(id)) {
      setNaoExiste(true);
      return;
    }
    Promise.all([buscarAntologia(id), buscarEu()])
      .then(([a, eu]) => {
        setAntologia(a);
        setMeuId(eu.id);
        setErro(null);
      })
      .catch((e) => {
        // Privada de outra pessoa também dá 404: a tela não revela que ela existe.
        if (ehNaoEncontrado(e)) setNaoExiste(true);
        else setErro(mensagemDeFalha(e, t("falha")));
      });
  }, [id, router]);

  // Desmarcar esta antologia no popover de um card aqui dentro tira o poema (ou a
  // renga) da lista na hora (o popover manda o id do original; repost puro conta como ele).
  useEffect(
    () =>
      ouvirMudancas(({ antologiaId, alvo, contem }) => {
        if (antologiaId === id && !contem) setAntologia((a) => a && semOAlvo(a, alvo));
      }),
    [id],
  );

  const cabecalho = <CabecalhoPagina titulo={t("antologia")} comoTitulo={false} voltar />;
  if (naoExiste)
    return (
      <Folha
        rotulo={t("naoEncontradaRotulo")}
        esquerda={
          <>
            {cabecalho}
            <div className="px-4 py-10 text-center">
              <h1 className="font-serifada text-xl">{t("naoEncontrada")}</h1>
              <p className="mt-1 text-sm text-tinta-suave">{t("apagadaOuPrivada")}</p>
              <Link
                href="/antologias"
                className="mt-4 inline-flex min-h-11 items-center text-sm text-destaque hover:underline"
              >
                {t("verMinhas")}
              </Link>
            </div>
          </>
        }
      />
    );
  if (erro)
    return (
      <Folha
        rotulo={erro}
        esquerda={
          <>
            {cabecalho}
            <AvisoDeErro className="m-4">{erro}</AvisoDeErro>
          </>
        }
      />
    );
  if (!antologia)
    return (
      <Folha
        rotulo={t("carregando")}
        esquerda={
          <>
            {cabecalho}
            <EsqueletoDaPaginaDaAntologia />
          </>
        }
      />
    );

  const dono = antologia.dono_id === meuId;

  async function tirar(alvo: Alvo) {
    await marcarNaAntologia(antologia!.id, alvo, false);
    setAntologia((a) => a && semOAlvo(a, alvo));
  }
  const itens = itensDaAntologia(antologia);

  return (
    <Folha
      rotulo={t("rotulo", { nome: antologia.nome })}
      direita={
        <div className="surgir">
          <FichaDaAntologia antologia={antologia} />
        </div>
      }
      esquerda={
        <div className="surgir">
          {cabecalho}
          <div className="linha-da-folha border-b border-borda pt-8 pb-6">
            {editando ? (
              <AntologiaFormulario
                inicial={antologia}
                textoDoBotao={t("salvar")}
                aoEnviar={async (dados) => {
                  const nova = await editarAntologia(antologia.id, dados);
                  setAntologia((a) => a && { ...a, ...nova });
                  setEditando(false);
                }}
                aoCancelar={() => setEditando(false)}
              />
            ) : (
              <Cabecalho
                antologia={antologia}
                dono={dono}
                aoEditar={() => setEditando(true)}
                aoApagar={async () => {
                  await apagarAntologia(antologia.id);
                  router.push("/antologias");
                }}
              />
            )}
          </div>

          {itens.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="font-serifada text-lg">{t("nenhumPoema")}</p>
              {dono && (
                <p className="mx-auto mt-1 max-w-sm text-sm text-tinta-suave">
                  {t("dica")}
                </p>
              )}
              {dono && (
                <Link
                  href="/"
                  className="mt-4 inline-flex min-h-11 items-center rounded-full border border-borda px-5 text-sm font-semibold realce"
                >
                  {t("irFeed")}
                </Link>
              )}
            </div>
          ) : (
            <>
              {itens.length > 1 && <Indice itens={itens} />}
              <h2 className="sr-only">{t("poemas")}</h2>
              <ol className="lista-da-folha divide-y divide-borda border-b border-borda">
                {itens.map((item) => (
                  <li
                    key={ancora(item)}
                    id={ancora(item)}
                    className="scroll-mt-14 transition-colors duration-700 ease-out target:bg-painel"
                  >
                    {item.tipo === "poema" ? (
                      <>
                        <PoemaCard post={item.poema} />
                        {dono && (
                          <TirarDaAntologia
                            qual={qualPoema(item.poema, t)}
                            aoTirar={() => tirar({ tipo: "poema", id: item.poema.id })}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <RengaCard renga={item.renga} />
                        {dono && (
                          <TirarDaAntologia
                            qual={t("qualRenga", { titulo: item.renga.titulo })}
                            aoTirar={() => tirar({ tipo: "renga", id: item.renga.id })}
                            recuo={false}
                          />
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      }
    />
  );
}

// A antologia sem o poema (ele mesmo, ou um repost puro dele) ou sem a renga.
function semOAlvo(antologia: AntologiaDetalhe, alvo: Alvo): AntologiaDetalhe {
  if (alvo.tipo === "renga") {
    const rengas = (antologia.rengas ?? []).filter((r) => r.id !== alvo.id);
    return { ...antologia, rengas, qtd: antologia.qtd - ((antologia.rengas ?? []).length - rengas.length) };
  }
  const fica = (p: Post) => p.id !== alvo.id && !(p.texto === "" && p.repost_de?.id === alvo.id);
  const poemas = antologia.poemas.filter(fica);
  return { ...antologia, poemas, qtd: antologia.qtd - (antologia.poemas.length - poemas.length) };
}

// O nome do poema no botão de tirar (repost puro mostra o original).
function qualPoema(poema: Post, t: ReturnType<typeof useTranslations<"AntologiaPagina">>): string {
  const original = poema.repost_de && poema.texto === "" ? poema.repost_de : poema;
  return original.titulo
    ? t("qualTitulo", { titulo: original.titulo })
    : t("qualDe", { username: original.autor.username });
}

// Um poema ou uma renga da antologia.
type Item = { tipo: "poema"; poema: Post } | { tipo: "renga"; renga: RengaDetalhe };

// Poemas e rengas numa lista só, na `ordem` em que foram guardados. Sem a ordem
// (resposta antiga), os poemas e depois as rengas.
function itensDaAntologia(antologia: AntologiaDetalhe): Item[] {
  const poemas = antologia.poemas.map((poema): Item => ({ tipo: "poema", poema }));
  const rengas = (antologia.rengas ?? []).map((renga): Item => ({ tipo: "renga", renga }));
  if (!antologia.ordem) return [...poemas, ...rengas];
  const porChave = new Map([...poemas, ...rengas].map((item) => [ancora(item), item]));
  return antologia.ordem.flatMap(({ tipo, id }) => porChave.get(`${tipo}-${id}`) ?? []);
}

// O poema que o leitor vê no card: num repost puro, o original.
function poemaVisivel(p: Post): Post {
  return p.repost_de && p.texto === "" ? p.repost_de : p;
}

function ancora(item: Item): string {
  return item.tipo === "poema" ? `poema-${item.poema.id}` : `renga-${item.renga.id}`;
}

// Como nos livros de poemas: o poema sem título entra no índice pelo primeiro verso.
function primeiroVerso(texto: string): string {
  return textoSemMarcas(texto).split("\n").find((linha) => linha.trim() !== "")?.trim() ?? "";
}

// O que o índice mostra de cada item: a renga pelo título, com os autores dela.
function linhaDoIndice(
  item: Item,
  t: ReturnType<typeof useTranslations<"AntologiaPagina">>,
): { titulo: string | null; primeiro: string; autor: string } {
  if (item.tipo === "renga") {
    const { renga } = item;
    return { titulo: renga.titulo, primeiro: "", autor: t("rengaDe", { nomes: renga.autores.map((a) => a.name).join(", ") }) };
  }
  const poema = poemaVisivel(item.poema);
  return {
    titulo: poema.titulo,
    primeiro: primeiroVerso(poema.texto),
    autor: poema.autor.name || `@${poema.autor.username}`,
  };
}

// Antologia com mais poemas que isto é "longa": o índice abre recolhido, para os
// poemas não ficarem lá embaixo; com até tantos, ele abre aberto e nem recolhe.
const POEMAS_NO_INDICE_ABERTO = 8;

// O índice da antologia, na ordem em que os poemas entraram: cada linha leva
// ao poema mais abaixo na página.
function Indice({ itens }: { itens: Item[] }) {
  const t = useTranslations("AntologiaPagina");
  const longa = itens.length > POEMAS_NO_INDICE_ABERTO;
  const [aberto, setAberto] = useState(!longa);
  const idLista = useId();

  return (
    <nav aria-labelledby="indice-da-antologia" className="linha-da-folha border-b border-borda pt-5 pb-4">
      {longa ? (
        <h2 id="indice-da-antologia" className="text-sm font-bold">
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls={idLista}
            onClick={() => setAberto((a) => !a)}
            className="-mx-2 -my-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 realce"
          >
            {t("indice")}
            <span className="font-normal text-tinta-suave tabular-nums">{t("nPoemas", { n: itens.length })}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-4 w-4 text-tinta-suave transition-transform duration-150 ${aberto ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </h2>
      ) : (
        <h2 id="indice-da-antologia" className="text-sm font-bold">
          {t("indice")}
        </h2>
      )}
      <ol id={idLista} hidden={longa && !aberto} className="mt-2">
        {itens.map((item, i) => {
          const { titulo, primeiro, autor } = linhaDoIndice(item, t);
          return (
            <li key={ancora(item)}>
              <a
                href={`#${ancora(item)}`}
                className="group -mx-2 flex min-h-11 items-baseline gap-3 rounded-lg px-2 py-2 realce"
              >
                <span className="w-5 shrink-0 text-right text-[0.8125rem] text-tinta-suave tabular-nums">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  {titulo ? (
                    <span className="block font-serifada font-semibold break-words group-hover:underline">
                      {titulo}
                    </span>
                  ) : (
                    <span className="block truncate font-serifada italic group-hover:underline">
                      {primeiro || t("semTitulo")}
                    </span>
                  )}
                  <span className="block truncate text-[0.8125rem] text-tinta-suave">{autor}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Cabecalho({
  antologia,
  dono,
  aoEditar,
  aoApagar,
}: {
  antologia: AntologiaDetalhe;
  dono: boolean;
  aoEditar: () => void;
  aoApagar: () => Promise<void>;
}) {
  const ta = useTranslations("Antologia");
  const t = useTranslations("AntologiaPagina");
  const { duplo } = useFolhas();
  return (
    <header>
      <h1 className="font-serifada text-[2rem] leading-tight font-semibold tracking-[-0.02em] break-words">
        {antologia.nome}
      </h1>
      {antologia.descricao && (
        <p className="mt-3 max-w-[60ch] font-serifada text-[1.0625rem] leading-relaxed break-words whitespace-pre-wrap italic">
          {antologia.descricao}
        </p>
      )}
      {/* Na página dupla, quem reuniu e quantos poemas ficam na ficha, à direita. */}
      {!duplo && (
        <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-tinta-suave">
          <span>{t("reunidaPor")}</span>
          <NomeAutor usuario={antologia.dono} className="font-semibold text-tinta" />
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {ta("nPoemas", { n: antologia.qtd })}
          </span>
          {!antologia.publica && (
            <span className="inline-flex items-center gap-x-1.5">
              <span aria-hidden="true">·</span>
              <SeloPrivada />
            </span>
          )}
        </p>
      )}
      {dono && (
        <div className="mt-3">
          <AcoesDoDono aoEditar={aoEditar} aoApagar={aoApagar} />
        </div>
      )}
    </header>
  );
}

// "apagar" pede confirmação ali mesmo (ConfirmacaoInline): vira
// "apagar a antologia? sim / não"; Esc ou clique fora cancelam.
function AcoesDoDono({ aoEditar, aoApagar }: { aoEditar: () => void; aoApagar: () => Promise<void> }) {
  const t = useTranslations("AntologiaPagina");
  const { ocupado: apagando, erro, executar } = useAcaoAssincrona(t("falhaApagar"));
  const apagar = () => executar(aoApagar);

  const acao = "min-h-11 cursor-pointer text-sm text-tinta-suave hover:text-tinta disabled:opacity-50";
  return (
    <div>
      <div className="flex items-center gap-5">
        <button type="button" onClick={aoEditar} disabled={apagando} className={acao}>
          {t("editar")}
        </button>
        <ConfirmacaoInline
          pergunta={t("apagarPergunta")}
          rotulo={apagando ? t("apagando") : t("apagar")}
          classeDoBotao={acao}
          aoConfirmar={apagar}
          desabilitado={apagando}
        />
      </div>
      <p className="text-xs text-tinta-suave">{t("naoApagaPoemas")}</p>
      {erro && <p className="mt-1 text-sm text-destaque">{erro}</p>}
    </div>
  );
}

// Alinhado ao texto do poema (depois da coluna do avatar, como as ações do card);
// na renga, que não tem avatar, ao texto dela (`recuo` falso).
function TirarDaAntologia({
  qual,
  aoTirar,
  recuo = true,
}: {
  qual: string;
  aoTirar: () => Promise<void>;
  recuo?: boolean;
}) {
  const t = useTranslations("AntologiaPagina");
  const { ocupado: tirando, erro, executar } = useAcaoAssincrona(t("falhaTirar"));
  const tirar = () => executar(aoTirar);

  // Um botão por poema ou renga: o rótulo diz qual.
  return (
    <div className={`pb-2 ${recuo ? "pl-[4.25rem]" : "px-4"}`}>
      <button
        type="button"
        onClick={tirar}
        aria-label={t("tirarQual", { qual })}
        disabled={tirando}
        className="min-h-11 cursor-pointer text-[0.8125rem] text-tinta-suave hover:text-destaque disabled:opacity-50"
      >
        {tirando ? t("tirando") : t("tirar")}
      </button>
      {erro && <p className="text-xs text-destaque">{erro}</p>}
    </div>
  );
}
