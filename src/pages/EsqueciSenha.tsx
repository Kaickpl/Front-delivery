import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { explicarErro, pedirTrocaSenha } from "../api";
import { LadoLogin } from "../components/LadoLogin";

type Etapa = "email" | "enviado";

export function EsqueciSenha() {
  const [params] = useSearchParams();
  const [etapa, setEtapa] = useState<Etapa>("email");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function solicitar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await pedirTrocaSenha(email);
      setEtapa("enviado");
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível solicitar a recuperação agora."));
    } finally {
      setEnviando(false);
    }
  }

  const mensagemDeErro = erro ? <p className="alerta-erro" role="alert">{erro}</p> : null;
  let conteudo;
  if (etapa === "enviado") {
    conteudo = (
      <div className="login__form form" role="status">
        <span className="login__icone" aria-hidden>✉️</span>
        <h1>Confira seu e-mail</h1>
        <p className="mudo">
          Se houver uma conta cadastrada com esse endereço, enviaremos um link para redefinir sua senha.
          O link é temporário e pode ser usado uma única vez.
        </p>
        <button type="button" className="botao botao--contorno" onClick={() => setEtapa("email")}>
          Tentar outro e-mail
        </button>
        <p className="login__rodape"><Link to="/entrar">Voltar para o login</Link></p>
      </div>
    );
  } else {
    conteudo = (
      <form className="login__form form" onSubmit={solicitar}>
        <h1>Esqueci minha senha</h1>
        <p className="mudo">Informe o e-mail do seu cadastro. Enviaremos um link para redefinir sua senha.</p>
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
          {enviando ? "Enviando…" : "Enviar link de recuperação"}
        </button>
        <p className="login__rodape">Lembrou? <Link to="/entrar">Voltar para o login</Link></p>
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