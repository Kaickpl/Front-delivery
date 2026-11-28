import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import type { Papel } from "../api/types";
import { PAPEIS } from "../formato";
import { useSessao } from "../store";

// Só orienta a navegação: cada rota do backend confere o token e a permissão de novo.
export function Protegida({ papel, permissao, children }: { papel?: Papel; permissao?: string; children: ReactNode }) {
  const { sessao, pode, saiu } = useSessao();
  const local = useLocation();

  if (!sessao) {
    // Quem acabou de sair volta ao início; quem não entrou (ou teve a sessão expirada) vai ao login.
    if (saiu) return <Navigate to="/" replace />;
    return <Navigate to={`/entrar?voltar=${encodeURIComponent(local.pathname + local.search)}`} replace />;
  }
  if ((papel && sessao.papel !== papel) || (permissao && !pode(permissao))) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Sem acesso</h1>
        <p className="mudo">
          Sua conta ({PAPEIS[sessao.papel]}) não tem permissão para abrir esta página.
        </p>
        <Link to="/" className="botao">
          Voltar ao início
        </Link>
      </section>
    );
  }
  return <>{children}</>;
}
