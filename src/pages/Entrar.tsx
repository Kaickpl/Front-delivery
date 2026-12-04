import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { caminhoSeguro, iniciarLogin, REDIRECT_URI } from "../api";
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
  const { sessao } = useSessao();
  const [params] = useSearchParams();
  const senhaRedefinida = useLocation().state?.senhaRedefinida === true;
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

      <div className="login__form form">
        <h1>Entrar</h1>
        {senhaRedefinida ? <p role="status">Senha redefinida. Entre com a nova senha.</p> : null}
        <p className="mudo">Você fará login com segurança na página da Identidade.</p>

        {erro ? (
          <p className="alerta-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <button type="button" className="botao botao--grande" onClick={() => void enviar()} disabled={enviando || outraOrigem}>
          {enviando ? "Abrindo login…" : "Continuar para entrar"}
        </button>

        <p className="login__rodape">
          <Link to="/esqueci-senha">Esqueci minha senha</Link>
        </p>
        <p className="login__rodape">
          Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link>
        </p>
        <p className="mudo pequeno login__rodape">Contas de cliente precisam estar ATIVAS para entrar.</p>
      </div>
    </section>
  );
}
