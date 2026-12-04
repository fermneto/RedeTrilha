"use client";
// "Mais de Fulano", no pé da página do poema e da renga: outros poemas da
// pessoa, como o índice de um livro (o título, ou o primeiro verso, e o começo
// do poema). Vem da primeira página do perfil dela; sem outros poemas ali, o
// bloco não aparece.

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { ItemDoIndice } from "@/components/ItemDoIndice";
import { buscarPoemasDoPerfil, outrosPoemas, type Alvo, type Post, type User } from "@/lib/api";

const QUANTOS = 3;
// A página do perfil de onde saem: folga para os reposts e as rengas que ficam de fora.
const DO_PERFIL = 20;

export function MaisDoAutor({ autor, aberto }: { autor: User; aberto: Alvo }) {
  const [poemas, setPoemas] = useState<Post[]>([]);
  const idDoTitulo = useId();

  useEffect(() => {
    let vivo = true;
    buscarPoemasDoPerfil(autor.username, null, DO_PERFIL)
      .then((pagina) => {
        if (vivo) setPoemas(outrosPoemas(pagina.items, autor.id, aberto, QUANTOS));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [autor.username, autor.id, aberto.tipo, aberto.id]);

  if (poemas.length === 0) return null;
  return <MaisDoAutorLista autor={autor} poemas={poemas} idDoTitulo={idDoTitulo} />;
}

function MaisDoAutorLista({ autor, poemas, idDoTitulo }: { autor: Post["autor"]; poemas: Post[]; idDoTitulo: string }) {
  const t = useTranslations("Mais");
  return (
    <section aria-labelledby={idDoTitulo} className="mt-12">
      <h2 id={idDoTitulo} className="text-sm font-bold">
        {t("de", { nome: autor.name })}
      </h2>
      <ul className="mt-2">
        {poemas.map((poema) => (
          <ItemDoIndice key={poema.id} poema={poema} />
        ))}
      </ul>
      <Link
        href={`/u/${autor.username}`}
        className="mt-1 inline-flex min-h-11 items-center text-[0.8125rem] font-semibold text-destaque hover:underline"
      >
        {t("todos", { nome: autor.name })}
      </Link>
    </section>
  );
}
