import { useState, type ChangeEvent } from "react";
import { consultarCep, explicarErro } from "../api";
import { cep, type EnderecoForm } from "../formato";

// Endereço da loja. O CEP preenche rua, bairro, cidade e UF pelo Perfis (ViaCEP).
export function CamposEndereco({ valor, onChange }: { valor: EnderecoForm; onChange: (e: EnderecoForm) => void }) {
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");

  const campo = (k: keyof EnderecoForm) => (e: ChangeEvent<HTMLInputElement>) => onChange({ ...valor, [k]: e.target.value });

  async function buscar() {
    const digitos = valor.cep.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setAviso("O CEP tem 8 dígitos.");
      return;
    }
    setBuscando(true);
    setAviso("");
    try {
      const r = await consultarCep(digitos);
      onChange({
        ...valor,
        cep: cep(r.cep),
        logradouro: r.logradouro ?? valor.logradouro,
        bairro: r.bairro ?? valor.bairro,
        cidade: r.cidade,
        uf: r.uf,
      });
      setAviso(r.logradouro ? "" : "CEP geral da cidade: preencha a rua e o bairro.");
    } catch (e) {
      setAviso(explicarErro(e, "Não foi possível consultar o CEP."));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <fieldset className="form grupo">
      <legend>Endereço</legend>
      <label htmlFor="end-cep">CEP</label>
      <div className="em-linha">
        <input
          id="end-cep"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="55290-000"
          required
          value={valor.cep}
          onChange={campo("cep")}
          onBlur={() => valor.cep.replace(/\D/g, "").length === 8 && !valor.cidade && void buscar()}
        />
        <button type="button" className="botao botao--contorno" onClick={buscar} disabled={buscando}>
          {buscando ? "Buscando…" : "Buscar CEP"}
        </button>
      </div>
      {aviso ? (
        <p className="mudo" role="status">
          {aviso}
        </p>
      ) : null}
      <label htmlFor="end-logradouro">Rua</label>
      <input id="end-logradouro" autoComplete="address-line1" required minLength={2} maxLength={150} value={valor.logradouro} onChange={campo("logradouro")} />
      <div className="par">
        <div>
          <label htmlFor="end-numero">Número</label>
          <input id="end-numero" required maxLength={10} value={valor.numero} onChange={campo("numero")} />
        </div>
        <div>
          <label htmlFor="end-complemento">Complemento</label>
          <input id="end-complemento" maxLength={100} value={valor.complemento} onChange={campo("complemento")} />
        </div>
      </div>
      <div className="par">
        <div>
          <label htmlFor="end-bairro">Bairro</label>
          <input id="end-bairro" required minLength={2} maxLength={100} value={valor.bairro} onChange={campo("bairro")} />
        </div>
        <div>
          <label htmlFor="end-cidade">Cidade</label>
          <input id="end-cidade" autoComplete="address-level2" required minLength={2} maxLength={100} value={valor.cidade} onChange={campo("cidade")} />
        </div>
      </div>
      <div className="par">
        <div>
          <label htmlFor="end-uf">UF</label>
          <input id="end-uf" autoComplete="address-level1" required maxLength={2} pattern="[A-Za-z]{2}" title="Sigla do estado, ex.: PE" value={valor.uf} onChange={campo("uf")} />
        </div>
        <div>
          <label htmlFor="end-referencia">Referência</label>
          <input id="end-referencia" maxLength={150} value={valor.referencia} onChange={campo("referencia")} />
        </div>
      </div>
    </fieldset>
  );
}
