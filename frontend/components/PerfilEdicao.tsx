"use client";
// Formulário inline do "Editar perfil": nome, bio e avatar_url (PATCH /usuarios/eu).

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AvisoDeErro } from "@/components/AvisoDeErro";
import { useAcaoAssincrona } from "@/hooks/useAcaoAssincrona";
import { editarPerfil, type Perfil } from "@/lib/api";

type Props = {
  perfil: Perfil;
  aoSalvar: (perfil: Perfil) => void;
  aoCancelar: () => void;
};

export function PerfilEdicao({ perfil, aoSalvar, aoCancelar }: Props) {
  const t = useTranslations("PerfilEdicao");
  const [name, setName] = useState(perfil.name);
  const [bio, setBio] = useState(perfil.bio);
  const [avatarUrl, setAvatarUrl] = useState(perfil.avatar_url);
  const { ocupado: salvando, erro, executar } = useAcaoAssincrona(t("falha"));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    // A bio vai como foi digitada: as quebras de linha ficam.
    await executar(async () => aoSalvar(await editarPerfil({ name, bio, avatar_url: avatarUrl.trim() })));
  }

  const campo = "w-full rounded border border-borda bg-papel px-3 py-2 text-tinta";
  return (
    <form onSubmit={salvar} className="space-y-4 rounded-lg border border-borda bg-papel-alto p-6">
      <label className="block text-sm">
        {t("nome")}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={80}
          className={`${campo} mt-1`}
        />
      </label>
      <label className="block text-sm">
        {t("bio")}
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={1000}
          rows={4}
          className={`${campo} mt-1 resize-y`}
        />
        <span className="mt-1 block text-xs text-tinta-suave">{bio.length}/1000</span>
      </label>
      <label className="block text-sm">
        {t("avatar")}
        <input
          type="url"
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          maxLength={500}
          placeholder="https://..."
          className={`${campo} mt-1`}
        />
      </label>

      {erro && <AvisoDeErro cantos="pequenos">{erro}</AvisoDeErro>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="cursor-pointer rounded bg-tinta px-4 py-2 text-sm text-papel disabled:opacity-50"
        >
          {salvando ? t("salvando") : t("salvar")}
        </button>
        <button
          type="button"
          onClick={aoCancelar}
          disabled={salvando}
          className="cursor-pointer rounded border border-borda px-4 py-2 text-sm disabled:opacity-50"
        >
          {t("cancelar")}
        </button>
      </div>
    </form>
  );
}
