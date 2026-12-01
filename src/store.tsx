import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { entrar as entrarNoAuth, observarSessao, recarregarPermissoes, sair as sairDoAuth, sessaoSalva } from "./api";
import type { Sessao } from "./api/types";

interface ValorSessao {
  sessao: Sessao | null;
  /** Permissão atual do papel no RBAC (ex.: "perfis:listar"). Só orienta a interface: quem decide é o backend. */
  pode: (permissao: string) => boolean;
  /** Faz o login com e-mail e senha e devolve a sessão (papel e permissões do RBAC). */
  entrar: (email: string, senha: string) => Promise<Sessao>;
  /** Revoga a sessão no Auth. Devolve false se o Auth não confirmou a revogação. */
  sair: () => Promise<boolean>;
  /** A sessão terminou porque o usuário saiu (e não porque expirou). */
  saiu: boolean;
}

const SessaoCtx = createContext<ValorSessao | null>(null);

export function Provedores({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(sessaoSalva);
  const [saiu, setSaiu] = useState(false);

  useEffect(
    () =>
      observarSessao((s) => {
        setSessao(s);
        if (s) setSaiu(false);
      }),
    [],
  );

  // Ao abrir o app, confere a sessão guardada no RBAC e traz as permissões atuais do papel.
  useEffect(() => {
    if (sessaoSalva()) void recarregarPermissoes().catch(() => undefined);
  }, []);

  const pode = useCallback((permissao: string) => !!sessao?.permissoes.includes(permissao), [sessao]);
  const entrar = useCallback((email: string, senha: string) => entrarNoAuth(email, senha), []);
  const sair = useCallback(() => {
    setSaiu(true);
    return sairDoAuth();
  }, []);

  const valor = useMemo<ValorSessao>(() => ({ sessao, pode, entrar, sair, saiu }), [sessao, pode, entrar, sair, saiu]);

  return <SessaoCtx.Provider value={valor}>{children}</SessaoCtx.Provider>;
}

export function useSessao(): ValorSessao {
  const c = useContext(SessaoCtx);
  if (!c) throw new Error("useSessao fora do provedor");
  return c;
}
