import type { Metadata, Viewport } from "next";
import { Literata, Schibsted_Grotesk } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { Layout } from "@/components/Layout";
import { NOME, SITE } from "@/lib/cartao";
import { LOCALE_INTL, type Lingua } from "@/lib/lingua";
import { SCRIPT_DO_TEMA } from "@/lib/tema";
import "./globals.css";

// Literata para os poemas: serifada de leitura longa, com eixo de tamanho óptico
// (opsz) e itálico de verdade. Schibsted Grotesk para a interface: grotesca de
// redação de jornal, firme nos rótulos pequenos e menos vista que a Inter.
const serifada = Literata({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--fonte-serifada",
  display: "swap",
});

const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--fonte-sans",
  display: "swap",
});

// Metadados de todas as páginas; as do poema, do perfil, da renga e da antologia
// trocam título, descrição e imagem no layout.tsx da rota (lib/cartaoServidor.tsx).
// O ícone, o apple-icon, o manifest e a imagem do cartão vêm dos arquivos de
// app/ (icon.svg, favicon.ico, apple-icon.png, manifest.ts, opengraph-image.tsx).
export async function generateMetadata(): Promise<Metadata> {
  const lingua = (await getLocale()) as Lingua;
  const descricao = (await getTranslations("Site"))("descricao");
  return {
    metadataBase: new URL(SITE),
    title: { default: NOME, template: `%s · ${NOME}` },
    description: descricao,
    applicationName: NOME,
    openGraph: { siteName: NOME, locale: LOCALE_INTL[lingua].replace("-", "_"), type: "website", title: NOME, description: descricao, url: "/" },
    twitter: { card: "summary_large_image", title: NOME, description: descricao },
  };
}

// A cor da barra do navegador no celular: o papel, claro ou escuro (globals.css).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#17150f" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // A língua da interface: o cookie das Preferências ou a do navegador (i18n/request.ts).
  const lingua = (await getLocale()) as Lingua;
  return (
    // O data-tema do <html> vem do script, antes da hidratação (lib/tema.ts).
    <html lang={LOCALE_INTL[lingua]} className={`${serifada.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DO_TEMA }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Layout>{children}</Layout>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
