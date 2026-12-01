import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ErroApi, explicarErro, redefinirSenha } from "../api";
import { LadoLogin } from "../components/LadoLogin";
import { useSessao } from "../store";

// O link do e-mail traz o token no fragmento (#token=...), que não vai para o servidor.
const tokenDoEndereco = () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

// POST /v1/senha/redefinir: troca a senha e o Auth encerra todas as sessões da conta.
export function RedefinirSenha() {
  const { sessao, sair } = useSessao();
  const [token] = useState(tokenDoEndereco);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [linkInvalido, setLinkInvalido] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [concluido, setConcluido] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha !== confirmacao) {
      setErro("As senhas não são iguais.");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      await redefinirSenha(token, senha);
      // O link já foi usado: tira o token do endereço e do histórico.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      // As sessões da conta foram revogadas no Auth; a deste navegador também sai.
      if (sessao) await sair();
      setConcluido(true);
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível trocar a senha."));
      setLinkInvalido(err instanceof ErroApi && err.status === 400);
    } finally {
      setEnviando(false);
    }
  }

  let conteudo;
  if (concluido) {
    conteudo = (
      <div className="login__form form" role="status">
        <span className="login__icone" aria-hidden>
          ✅
        </span>
        <h1>Senha alterada!</h1>
        <p>Por segurança, encerramos as sessões que estavam abertas com a senha antiga.</p>
        <Link to="/entrar" className="botao botao--grande">
          Entrar com a nova senha
        </Link>
      </div>
    );
  } else if (!token) {
    conteudo = (
      <div className="login__form form">
        <h1>Link incompleto</h1>
        <p className="mudo">
          Abra o link exatamente como chegou no e-mail. Se ele não funcionar, peça um novo.
        </p>
        <Link to="/esqueci-senha" className="botao botao--grande">
          Pedir um novo link
        </Link>
      </div>
    );
  } else {
    conteudo = (
      <form className="login__form form" onSubmit={enviar}>
        <h1>Nova senha</h1>
        <p className="mudo">Escolha uma senha de 6 a 30 caracteres.</p>

        <label htmlFor="nova-senha">Nova senha</label>
        <div className="senha">
          <input
            id="nova-senha"
            type={verSenha ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={30}
            autoFocus
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <button
            type="button"
            className="senha__ver"
            aria-pressed={verSenha}
            aria-controls="nova-senha"
            onClick={() => setVerSenha(!verSenha)}
          >
            {verSenha ? "Ocultar" : "Mostrar"}
          </button>
        </div>

        <label htmlFor="nova-senha-confirmacao">Confirme a nova senha</label>
        <input
          id="nova-senha-confirmacao"
          type={verSenha ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
        />

        {erro ? (
          <p className="alerta-erro" role="alert">
            {erro} {linkInvalido ? <Link to="/esqueci-senha">Pedir um novo link</Link> : null}
          </p>
        ) : null}

        <button type="submit" className="botao botao--grande" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar nova senha"}
        </button>
      </form>
    );
  }

  return (
    <section className="login">
      <LadoLogin frase="Quase lá: escolha uma senha nova e volte a pedir." />
      {conteudo}
    </section>
  );
}
