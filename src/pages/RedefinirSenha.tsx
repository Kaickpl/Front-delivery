import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ErroApi, explicarErro, trocarSenha } from "../api";
import { LadoLogin } from "../components/LadoLogin";

// O link do e-mail traz o token no fragmento (#token=...), que não vai para o servidor.
const tokenDoEndereco = () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

// POST /v1/senha/redefinir: troca a senha e o Auth encerra todas as sessões da conta.
export function RedefinirSenha() {
  const { hash } = useLocation();
  return <FormularioRedefinicao key={hash} />;
}

function FormularioRedefinicao() {
  const navigate = useNavigate();
  const [token] = useState(tokenDoEndereco);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [linkInvalido, setLinkInvalido] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (window.location.hash) {
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
    }
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha !== confirmacao) {
      setErro("As senhas não são iguais.");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      await trocarSenha(token, senha);
      navigate("/entrar", { replace: true, state: { senhaRedefinida: true } });
    } catch (err) {
      if (err instanceof ErroApi && err.status === 400) {
        setLinkInvalido(true);
      } else {
        setErro(explicarErro(err, "Não foi possível redefinir a senha."));
      }
    } finally {
      setEnviando(false);
    }
  }

  const formatoInvalido = Boolean(token) && !/^[A-Za-z0-9_-]{43}$/.test(token);
  let conteudo;
  if (!token || formatoInvalido || linkInvalido) {
    conteudo = (
      <div className="login__form form" role="status">
        <h1>{token ? "Link inválido ou expirado" : "Link incompleto"}</h1>
        <p className="mudo">Peça um novo link para redefinir a sua senha.</p>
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
            {erro}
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
      <LadoLogin frase="Escolha uma nova senha para sua conta." />
      {conteudo}
    </section>
  );
}
