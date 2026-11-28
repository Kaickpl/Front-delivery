import { useState } from "react";
import { explicarErro } from "../api";

// Exclusão em dois passos: o primeiro clique só pede confirmação.
export function ApagarConta({
  titulo = "Apagar conta",
  descricao,
  rotulo = "Apagar conta",
  aoApagar,
}: {
  titulo?: string;
  descricao: string;
  rotulo?: string;
  aoApagar: () => Promise<void>;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [erro, setErro] = useState("");

  async function apagar() {
    setErro("");
    setApagando(true);
    try {
      await aoApagar();
    } catch (e) {
      setErro(explicarErro(e, "Não foi possível apagar."));
      setApagando(false);
    }
  }

  return (
    <section className="cartao perigo">
      <h2>{titulo}</h2>
      <p className="mudo">{descricao}</p>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : null}
      {confirmando ? (
        <div className="acoes">
          <button type="button" className="botao botao--perigo" onClick={apagar} disabled={apagando}>
            {apagando ? "Apagando…" : "Sim, apagar de vez"}
          </button>
          <button type="button" className="botao botao--contorno" onClick={() => setConfirmando(false)} disabled={apagando}>
            Cancelar
          </button>
        </div>
      ) : (
        <div className="acoes">
          <button type="button" className="botao botao--contorno botao--perigo-contorno" onClick={() => setConfirmando(true)}>
            {rotulo}
          </button>
        </div>
      )}
    </section>
  );
}
