import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { caminhoSeguro, explicarErro, REDIRECT_URI } from "../api";
import type { Papel } from "../api/types";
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
  const { sessao, entrar } = useSessao();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const voltar = caminhoSeguro(params.get("voltar"));
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const destinoDe = (papel: Papel) => (voltar === "/" || voltar === "/entrar" ? INICIO[papel] : voltar);

  // O Auth devolve o código no endereço de retorno cadastrado (OAUTH_REDIRECT_URI), e o
  // front só consegue lê-lo na mesma origem. Se o site foi aberto por outro endereço
  // (ex.: 127.0.0.1), troca antes de mostrar o formulário.
  const origemDoRetorno = new URL(REDIRECT_URI, window.location.href).origin;
  const outraOrigem = window.location.origin !== origemDoRetorno;
  useEffect(() => {
    if (outraOrigem) window.location.replace(`${origemDoRetorno}/entrar${window.location.search}`);
  }, [outraOrigem, origemDoRetorno]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const s = await entrar(email, senha);
      navegar(destinoDe(s.papel), { replace: true });
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível entrar."));
      setSenha("");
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
      <div className="login__lado">
        <span className="login__marca">zeppel</span>
        <p className="login__frase">Lojas, entregas e pedidos de Garanhuns num lugar só.</p>
        <ul className="login__icones" aria-hidden>
          <li>🍕</li>
          <li>🍔</li>
          <li>🍣</li>
          <li>🥗</li>
          <li>🛵</li>
        </ul>
      </div>

      <form className="login__form form" onSubmit={enviar}>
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

        <button type="submit" className="botao botao--grande" disabled={enviando || outraOrigem}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>

        <p className="login__rodape">
          Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link>
        </p>
        <p className="mudo pequeno login__rodape">Contas de cliente entram depois da aprovação de um administrador.</p>
      </form>
    </section>
  );
}
