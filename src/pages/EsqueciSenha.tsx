import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErroApi, explicarErro, pedirTrocaSenha, trocarSenha } from "../api";
import { LadoLogin } from "../components/LadoLogin";
import { useSessao } from "../store";

type Etapa = "email" | "senha" | "pronto";

// Troca de senha simplificada (projeto da disciplina): o e-mail cadastrado libera, na hora,
// a escolha da nova senha. POST /v1/senha/esqueci devolve o token; /v1/senha/redefinir troca.
export function EsqueciSenha() {
  const { sessao, sair } = useSessao();
  const [params] = useSearchParams();
  const [etapa, setEtapa] = useState<Etapa>("email");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [token, setToken] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function buscarConta(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      setToken((await pedirTrocaSenha(email)).token);
      setEtapa("senha");
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível continuar agora."));
    } finally {
      setEnviando(false);
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (senha !== confirmacao) {
      setErro("As senhas não são iguais.");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      await trocarSenha(token, senha);
      // O Auth encerrou todas as sessões da conta; a deste navegador também sai.
      if (sessao) await sair();
      setEtapa("pronto");
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível trocar a senha."));
      if (err instanceof ErroApi && err.status === 400) voltarAoEmail(false);
    } finally {
      setEnviando(false);
    }
  }

  function voltarAoEmail(limparErro = true) {
    setEtapa("email");
    setToken("");
    setSenha("");
    setConfirmacao("");
    if (limparErro) setErro("");
  }

  const mensagemDeErro = erro ? (
    <p className="alerta-erro" role="alert">
      {erro}
    </p>
  ) : null;

  let conteudo;
  if (etapa === "pronto") {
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
  } else if (etapa === "senha") {
    conteudo = (
      <form className="login__form form" onSubmit={salvar}>
        <h1>Nova senha</h1>
        <p className="mudo">
          Conta: <b>{email.trim()}</b>. Escolha uma senha de 6 a 30 caracteres.
        </p>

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

        {mensagemDeErro}

        <button type="submit" className="botao botao--grande" disabled={enviando}>
          {enviando ? "Salvando…" : "Trocar senha"}
        </button>
        <button type="button" className="botao botao--contorno" onClick={() => voltarAoEmail()}>
          Usar outro e-mail
        </button>
      </form>
    );
  } else {
    conteudo = (
      <form className="login__form form" onSubmit={buscarConta}>
        <h1>Esqueci minha senha</h1>
        <p className="mudo">Informe o e-mail do seu cadastro para escolher uma nova senha.</p>

        <label htmlFor="esqueci-email">E-mail</label>
        <input
          id="esqueci-email"
          type="email"
          autoComplete="username"
          placeholder="voce@exemplo.com"
          required
          maxLength={255}
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        {mensagemDeErro}

        <button type="submit" className="botao botao--grande" disabled={enviando}>
          {enviando ? "Procurando…" : "Continuar"}
        </button>
        <p className="login__rodape">
          Lembrou? <Link to="/entrar">Voltar para o login</Link>
        </p>
      </form>
    );
  }

  return (
    <section className="login">
      <LadoLogin frase="Acontece. Em poucos passos você escolhe uma senha nova." />
      {conteudo}
    </section>
  );
}
