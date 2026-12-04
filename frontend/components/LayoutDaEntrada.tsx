"use client";
// A landing do Verso, a porta de entrada sem login: em "/" (quando não há token) e
// em /login. Como a entrada do Instagram: a marca pequena no canto de cima e, no
// meio da tela, a frase centralizada com a vitrine em leque embaixo
// (LayoutDaEntradaVitrine.tsx) e, à direita, o cartão de entrar com o "Criar
// conta". No desktop a largura se divide em duas metades fixas (55% e 45% da
// tela): a frase e o leque ficam no centro da metade esquerda, e o cartão de
// entrar fica a 5.5vw do começo da metade direita, mais perto do leque. Os dois
// ficam centrados na vertical.
// Embaixo, o rodapé de largura total.
// Abaixo de 1024 px empilha: marca, frase, formulário e vitrine (pelo `order`; a
// única parte interativa é o formulário, então o foco segue a mesma ordem).
//
// Por trás do formulário, a capa do livro fechado (components/CapaDoLivro.tsx),
// um pouco maior que ele: o cartão de entrar é a etiqueta de papel colada na
// capa, e o "ou" e o "Criar conta" ficam gravados no pano. Ao entrar, o
// formulário some (a capa fica limpa, com o nome), a frase e a vitrine deslizam
// para a esquerda ([data-sai]) e a capa cresce até o livro e abre.

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AvisoDeErro } from "@/components/AvisoDeErro";
import { CapaDaEntrada, useAbrirCapa } from "@/components/CapaDoLivro";
import { Vitrine } from "@/components/LayoutDaEntradaVitrine";
import { buscarEu, entrar, ErroDaApi, mensagemDeFalha, salvarToken, temToken } from "@/lib/api";

type Props = {
  // Para onde ir depois de entrar (já passado pelo destinoSeguro).
  destino?: string;
  // Só no /login: lá a pessoa veio para entrar, então o cursor já fica no campo.
  focarAoAbrir?: boolean;
};

export function TelaDeEntrada({ destino = "/", focarAoAbrir = false }: Props) {
  const t = useTranslations("Entrada");
  const tn = useTranslations("Nav");
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <Link
        href="/"
        aria-label={tn("versoInicio")}
        data-sai="sumir"
        className="mx-6 mt-6 self-start rounded-lg px-1 font-serifada text-[2rem] leading-none font-semibold italic tracking-tight lg:mx-10 lg:mt-10"
      >
        <span aria-hidden="true">Verso</span>
      </Link>

      <main className="flex flex-1 flex-col items-center px-6 pt-10 pb-16 lg:grid lg:grid-cols-[55%_45%] lg:content-center lg:gap-x-0 lg:gap-y-10 lg:px-0 lg:py-0 lg:[grid-template-areas:'frase_entrar''leque_entrar']">
        <h1 data-sai="deslizar" className="order-1 text-center text-[2.25rem] leading-[1.1] font-semibold text-balance lg:justify-self-center lg:px-6 lg:text-[2.75rem] lg:[grid-area:frase] xl:text-[3.25rem]">
          {t.rich("frase", { em: (c) => <em className="font-serifada font-medium text-destaque">{c}</em> })}
        </h1>

        <section aria-labelledby="titulo-entrar" className="relative order-2 mt-14 w-full max-w-sm lg:mt-0 lg:w-[24rem] lg:max-w-none lg:ml-[5.5vw] lg:self-center lg:justify-self-start lg:[grid-area:entrar] 2xl:w-[26rem]">
          <CapaDaEntrada className="absolute -inset-x-4 -inset-y-5 lg:-inset-x-5 lg:-inset-y-8 xl:-inset-x-8" />
          <FormularioDeEntrada destino={destino} focarAoAbrir={focarAoAbrir} />
        </section>

        {/* O pb-10 do desktop conta a sobra dos cartões de trás (mais baixos e
            girados), para o leque inteiro, e não só o cartão do centro, ficar
            no meio da altura. */}
        <div data-sai="deslizar" className="order-3 mt-14 flex justify-center lg:mt-0 lg:justify-self-center lg:pb-10 lg:[grid-area:leque]">
          <Vitrine />
        </div>
      </main>

      <footer data-sai="sumir" className="border-t border-borda px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-center text-xs text-tinta-suave">
        © 2026 Verso
      </footer>
    </div>
  );
}

// Mesmos estilos do Compositor (input arredondado, foco na cor de destaque).
const CAMPO =
  "mt-1 w-full rounded-xl border border-borda bg-papel-alto px-3 py-2 font-normal lg:mt-1.5 lg:min-h-12 text-tinta transition-colors duration-150 focus:border-destaque focus:ring-2 focus:ring-destaque/25 focus:outline-none";

// Login: troca username e senha por um token (POST /auth/login), guarda o token
// e vai para o destino. Com token já salvo, confere se ele ainda vale antes de
// mostrar o formulário (em /login; em "/" o Layout só mostra a landing sem token).
function FormularioDeEntrada({ destino, focarAoAbrir }: Required<Props>) {
  const t = useTranslations("Entrada");
  const router = useRouter();
  const abrirCapa = useAbrirCapa();
  const [username, setUsername] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [conferindo, setConferindo] = useState(true);

  useEffect(() => {
    if (!temToken()) {
      setConferindo(false);
      return;
    }
    // Token inválido: o api.ts já o apaga no 401; aí o formulário aparece.
    buscarEu()
      .then(() => router.replace(destino))
      .catch(() => setConferindo(false));
  }, [router, destino]);

  async function aoEntrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const { token } = await entrar(username, senha);
      // Só com o login certo: o formulário some, a vitrine sai, a capa cresce até
      // o livro (o token é gravado e a navegação acontece por baixo dela) e abre.
      // A rota de destino já vai carregando enquanto a capa se move.
      router.prefetch(destino);
      abrirCapa({
        destino,
        navegar: () => {
          salvarToken(token);
          router.replace(destino);
        },
      });
    } catch (err) {
      if (err instanceof ErroDaApi && err.status === 401) setErro(t("incorretos"));
      else setErro(mensagemDeFalha(err, t("falhaEntrar")));
      setEnviando(false);
    }
  }

  // Enquanto confere o token, o formulário ocupa o lugar dele, invisível: a
  // página não pula quando ele aparece.
  return (
    <div data-sai="sumir" aria-busy={conferindo} className={`relative ${conferindo ? "invisible" : ""}`}>
      <form
        onSubmit={aoEntrar}
        className="space-y-4 rounded-2xl border border-borda bg-painel p-6 shadow-[0_1px_2px_rgb(0_0_0/0.3),0_6px_16px_-8px_rgb(0_0_0/0.45)] lg:space-y-5 lg:p-8"
      >
        <h2 id="titulo-entrar" className="text-xl lg:pb-2 lg:text-2xl">
          {t("entrarNoVerso")}
        </h2>

        <label className="block text-sm font-semibold">
          {t("username")}
          <input
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus={focarAoAbrir && !conferindo}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={erro !== null}
            aria-describedby={erro ? "erro-login" : undefined}
            className={CAMPO}
          />
        </label>

        <label className="block text-sm font-semibold">
          {t("senha")}
          <input
            name="password"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoComplete="current-password"
            aria-invalid={erro !== null}
            aria-describedby={erro ? "erro-login" : undefined}
            className={CAMPO}
          />
        </label>

        <div id="erro-login" aria-live="polite">
          {erro && <AvisoDeErro>{erro}</AvisoDeErro>}
        </div>

        <button
          type="submit"
          disabled={enviando}
          className="min-h-11 w-full cursor-pointer rounded-full bg-destaque lg:min-h-12 px-5 text-sm font-bold text-papel transition-[filter] duration-150 hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
        >
          {enviando ? t("entrando") : t("entrar")}
        </button>
      </form>

      {/* Gravados no pano da capa: a cor da gravura (11:1; a 80%, acima de 7:1). */}
      <div className="my-5 flex items-center gap-3 text-xs text-gravura/80 lg:my-8" role="separator" aria-label={t("ou")}>
        <span aria-hidden="true" className="h-px flex-1 bg-gravura/25" />
        <span aria-hidden="true">{t("ou")}</span>
        <span aria-hidden="true" className="h-px flex-1 bg-gravura/25" />
      </div>

      <Link
        href="/cadastro"
        className="flex min-h-11 w-full items-center justify-center rounded-full border border-gravura/45 px-5 text-sm font-bold text-gravura transition-colors duration-150 hover:bg-white/6 focus-visible:outline-gravura lg:min-h-12"
      >
        {t("criarConta")}
      </Link>
    </div>
  );
}
