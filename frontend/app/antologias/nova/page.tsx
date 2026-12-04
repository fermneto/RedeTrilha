"use client";
// Nova antologia, pelo seletor de formato do "Escrever" (FormatoDeEscrita): nome,
// descrição e o switch Pública/Privada, e daí para a antologia recém-criada.
// Cancelar volta para onde a pessoa estava (ou para o início, se abriu direto).

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { AntologiaFormulario } from "@/components/AntologiaFormulario";
import { CabecalhoPagina } from "@/components/CabecalhoPagina";
import { FormatoDeEscrita } from "@/components/FormatoDeEscrita";
import { useLoginObrigatorio } from "@/hooks/useSessaoObrigatoria";
import { criarAntologia } from "@/lib/api";

export default function NovaAntologiaPage() {
  const router = useRouter();
  const t = useTranslations("Escrever");

  useLoginObrigatorio();

  return (
    <div>
      <CabecalhoPagina titulo={t("escrever")} voltar />
      <FormatoDeEscrita atual="antologia" />
      <div className="px-4 py-5">
        <p className="mb-5 text-sm text-tinta-suave">
          {t("antologiaIntro")}
        </p>
        <AntologiaFormulario
          textoDoBotao={t("criarAntologia")}
          aoEnviar={async (dados) => {
            const nova = await criarAntologia(dados);
            router.push(`/antologias/${nova.id}`);
          }}
          aoCancelar={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        />
      </div>
    </div>
  );
}
