import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { caminhoSeguro, iniciarLogin, REDIRECT_URI } from "../api";
import type { Papel } from "../api/types";
import { LadoLogin } from "../components/LadoLogin";
import { PAPEIS } from "../formato";
import { useSessao } from "../store";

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
  const [iniciando, setIniciando] = useState(false);
  const destinoDe = (papel: Papel) => (voltar === "/" || voltar === "/entrar" ? INICIO[papel] : voltar);
  const origemDoRetorno = new URL(REDIRECT_URI, window.location.href).origin;
  const outraOrigem = window.location.origin !== origemDoRetorno;

  useEffect(() => {
    if (outraOrigem) window.location.replace(`${origemDoRetorno}/entrar${window.location.search}`);
  }, [outraOrigem, origemDoRetorno]);

  async function entrar() {
    setErro("");
    setIniciando(true);
    try {
      // A navegação completa ao Auth permite que o navegador grave o cookie SSO.
      await iniciarLogin(voltar);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível iniciar o login.");
      setIniciando(false);
    }
  }

  if (sessao) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Você já entrou</h1>
        <p className="mudo">Sua sessão está ativa como {PAPEIS[sessao.papel]}.</p>
        <Link to={destinoDe(sessao.papel)} className="botao">Continuar</Link>
      </section>
    );
  }

  return (
    <section className="login">
      <LadoLogin />
      <div className="login__form form">
        <h1>Entrar</h1>
        <p className="mudo">Você será direcionado à Identidade para entrar com segurança.</p>
        {erro ? <p className="alerta-erro" role="alert">{erro}</p> : null}
        <button type="button" className="botao botao--grande" onClick={() => void entrar()} disabled={iniciando}>
          {iniciando ? "Abrindo login…" : "Entrar com sua conta"}
        </button>
        <p className="login__rodape"><Link to="/esqueci-senha">Esqueci minha senha</Link></p>
        <p className="login__rodape">Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link></p>
        <p className="mudo pequeno login__rodape">Contas precisam estar ATIVAS para entrar.</p>
      </div>
    </section>
  );
}
