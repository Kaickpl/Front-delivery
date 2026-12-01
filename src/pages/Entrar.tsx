import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { caminhoSeguro, iniciarLogin, REDIRECT_URI } from "../api";
import type { Papel } from "../api/types";
import { LadoLogin } from "../components/LadoLogin";
import { PAPEIS } from "../formato";
import { useSessao } from "../store";

// Para onde cada papel vai quando o login não pediu uma página específica.
const INICIO: Record<Papel, string> = {
  CLIENTE: "/conta",
  LOJA: "/minha-loja",
  ENTREGADOR: "/entregador",
  ADMIN: "/admin",
};

export function Entrar() {
  const { sessao } = useSessao();
  const [params] = useSearchParams();
  const voltar = caminhoSeguro(params.get("voltar"));
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const destinoDe = (papel: Papel) => (voltar === "/" || voltar === "/entrar" ? INICIO[papel] : voltar);

  // A URL de retorno precisa ser a mesma origem em que o Front está aberto.
  const origemDoRetorno = new URL(REDIRECT_URI, window.location.href).origin;
  const outraOrigem = window.location.origin !== origemDoRetorno;
  useEffect(() => {
    if (outraOrigem) window.location.replace(`${origemDoRetorno}/entrar${window.location.search}`);
  }, [outraOrigem, origemDoRetorno]);

  async function enviar() {
    setErro("");
    setEnviando(true);
    try {
      await iniciarLogin(voltar);
    } catch {
      setErro("Não foi possível iniciar o login. Tente novamente.");
      setEnviando(false);
    }
  }

  if (sessao && !enviando) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Você já entrou</h1>
        <p className="mudo">Sua sessão está ativa como {PAPEIS[sessao.papel]}.</p>
        <Link to={destinoDe(sessao.papel)} className="botao">
          Continuar
        </Link>
      </section>
    );
  }

  return (
    <section className="login">
      <LadoLogin />

      <div className="login__form form">
        <h1>Entrar</h1>
        <p className="mudo">Use o e-mail e a senha do seu cadastro.</p>

        <label htmlFor="login-email">E-mail</label>
        <input
          id="login-email"
          type="email"
          autoComplete="username"
          placeholder="voce@exemplo.com"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="login-senha">Senha</label>
        <div className="senha">
          <input
            id="login-senha"
            type={verSenha ? "text" : "password"}
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <button
            type="button"
            className="senha__ver"
            aria-pressed={verSenha}
            aria-controls="login-senha"
            onClick={() => setVerSenha(!verSenha)}
          >
            {verSenha ? "Ocultar" : "Mostrar"}
          </button>
        </div>

        {erro ? (
          <p className="alerta-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <button type="button" className="botao botao--grande" onClick={() => void enviar()} disabled={enviando || outraOrigem}>
          {enviando ? "Abrindo login…" : "Continuar para entrar"}
        </button>

        <p className="login__rodape">
          Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link>
        </p>
        <p className="mudo pequeno login__rodape">Contas de cliente precisam estar ATIVAS para entrar.</p>
      </div>
    </section>
  );
}
