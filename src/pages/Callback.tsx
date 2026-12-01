import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { concluirLogin, explicarErro } from "../api";
import type { Papel } from "../api/types";

// Para onde cada papel vai quando o login não pediu uma página específica.
const INICIO: Record<Papel, string> = {
  CLIENTE: "/conta",
  LOJA: "/minha-loja",
  ENTREGADOR: "/entregador",
  ADMIN: "/admin",
};

// Retorno do Authorization Code: troca o código e o verificador PKCE pelos tokens.
export function OAuthCallback() {
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const [erro, setErro] = useState("");
  const code = params.get("code");
  const state = params.get("state");
  const semCodigo = !code || !state;

  useEffect(() => {
    if (!code || !state) return;
    let ativo = true;
    concluirLogin(window.location.search)
      .then(({ sessao, voltar }) => {
        if (ativo) navegar(voltar === "/" ? INICIO[sessao.papel] : voltar, { replace: true });
      })
      .catch((e) => ativo && setErro(explicarErro(e, "Não foi possível concluir o login.")));
    return () => {
      ativo = false;
    };
  }, [code, state, navegar]);

  const mensagem = semCodigo ? "O login não devolveu um código. Comece de novo pela página Entrar." : erro;
  if (!mensagem) return <p className="vazio">Concluindo o login…</p>;

  return (
    <section className="cartao cartao--estreito">
      <h1>Não foi possível entrar</h1>
      <p className="erro" role="alert">
        {mensagem}
      </p>
      <Link to="/entrar" className="botao">
        Tentar de novo
      </Link>
    </section>
  );
}
