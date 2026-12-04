import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { explicarErro, pedirTrocaSenha } from "../api";
import { LadoLogin } from "../components/LadoLogin";

export function EsqueciSenha() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(() => params.get("email") ?? "");
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function solicitar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      setMensagem((await pedirTrocaSenha(email)).mensagem);
    } catch (err) {
      setErro(explicarErro(err, "Não foi possível solicitar a recuperação agora."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="login">
      <LadoLogin frase="Recupere o acesso à sua conta." />
      {mensagem ? (
        <div className="login__form form">
          <h1>Confira seu e-mail</h1>
          <p role="status">{mensagem} Confira também a pasta de spam.</p>
          <button type="button" className="botao botao--contorno" onClick={() => setMensagem("")}>
            Pedir outro link
          </button>
          <Link to="/entrar">Voltar para o login</Link>
        </div>
      ) : (
        <form className="login__form form" onSubmit={solicitar}>
          <h1>Esqueci minha senha</h1>
          <label htmlFor="esqueci-email">E-mail</label>
          <input
            id="esqueci-email"
            type="email"
            autoComplete="username"
            required
            maxLength={255}
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {erro ? <p className="alerta-erro" role="alert">{erro}</p> : null}
          <button type="submit" className="botao botao--grande" disabled={enviando}>
            {enviando ? "Solicitando…" : "Pedir link"}
          </button>
          <Link to="/entrar">Voltar para o login</Link>
        </form>
      )}
    </section>
  );
}
