// As chaves das mensagens (messages/pt.json) tipadas: t("chave") que não existe é
// erro de compilação, e não um texto faltando na tela.
import type mensagens from "./messages/pt.json";

declare module "next-intl" {
  interface AppConfig {
    Messages: typeof mensagens;
  }
}
