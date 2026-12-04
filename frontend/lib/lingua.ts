// As línguas da interface do Verso e a escolha do leitor. A interface nasce em
// português; o inglês é a segunda língua. O cookie guarda a escolha das
// Preferências; sem ele, vale a língua do navegador (i18n/request.ts).
export const LINGUAS = ["pt", "en"] as const;
export type Lingua = (typeof LINGUAS)[number];
export const LINGUA_PADRAO: Lingua = "pt";
export const COOKIE_DA_LINGUA = "lingua";

// "en-US,en;q=0.9,pt;q=0.8" → "en". A primeira língua da lista que o Verso tem;
// null se nenhuma (e aí vale o padrão).
export function linguaDoAcceptLanguage(cabecalho: string | null): Lingua | null {
  if (!cabecalho) return null;
  const pedidas = cabecalho
    .split(",")
    .map((parte) => {
      const [codigo, ...params] = parte.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { codigo: codigo.split("-")[0].toLowerCase(), q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((p) => p.codigo && p.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const p of pedidas) if ((LINGUAS as readonly string[]).includes(p.codigo)) return p.codigo as Lingua;
  return null;
}

// Grava a escolha por um ano. Quem chama recarrega a página (router.refresh) para o
// servidor desenhar tudo na língua nova.
export function escolherLingua(lingua: Lingua) {
  document.cookie = `${COOKIE_DA_LINGUA}=${lingua}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

// A língua da página atual, no cliente (o <html lang> que o layout escreve).
export function linguaDaPagina(): Lingua {
  if (typeof document === "undefined") return LINGUA_PADRAO;
  return document.documentElement.lang.startsWith("en") ? "en" : "pt";
}

// O código BCP 47 para Intl (datas e números).
export const LOCALE_INTL: Record<Lingua, string> = { pt: "pt-BR", en: "en-US" };
export const emIngles = () => linguaDaPagina() === "en";
