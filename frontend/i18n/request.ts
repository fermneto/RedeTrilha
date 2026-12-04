// A língua da interface, sem prefixo na URL (next-intl "without i18n routing"):
// o cookie `lingua` (a escolha feita nas Preferências) manda; sem ele, a língua do
// navegador (Accept-Language): inglês para quem pede inglês, português para o resto.
import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { COOKIE_DA_LINGUA, LINGUAS, LINGUA_PADRAO, type Lingua, linguaDoAcceptLanguage } from "@/lib/lingua";

export default getRequestConfig(async () => {
  const escolhida = (await cookies()).get(COOKIE_DA_LINGUA)?.value;
  const locale: Lingua = (LINGUAS as readonly string[]).includes(escolhida ?? "")
    ? (escolhida as Lingua)
    : linguaDoAcceptLanguage((await headers()).get("accept-language")) ?? LINGUA_PADRAO;
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    timeZone: "America/Fortaleza",
  };
});
