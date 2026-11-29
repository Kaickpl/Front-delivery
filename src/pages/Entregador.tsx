import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { alterarStatusEntregador, apagarEntregador, editarEntregador, explicarErro, obterEntregador } from "../api";
import type { Entregador, StatusEntregador, TipoVeiculo } from "../api/types";
import { ApagarConta } from "../components/ApagarConta";
import { Campo } from "../components/Campo";
import { Selo } from "../components/Selo";
import { documento, STATUS_CONTA, STATUS_ENTREGADOR, VEICULOS } from "../formato";
import { useSessao } from "../store";

const ICONES: Record<TipoVeiculo, string> = { BICICLETA: "🚲", MOTO: "🛵", CARRO: "🚗" };

export function PainelEntregador() {
  const { sessao, sair } = useSessao();
  const navegar = useNavigate();
  const entregadorId = sessao?.contaId ?? "";
  const [entregador, setEntregador] = useState<Entregador | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    // GET /entregadores/{id} com perfil:ler_proprio: só a própria conta.
    obterEntregador(entregadorId)
      .then((e) => ativo && setEntregador(e))
      .catch((e) => ativo && setErro(explicarErro(e, "Não foi possível carregar o seu perfil.")));
    return () => {
      ativo = false;
    };
  }, [entregadorId]);

  if (erro) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Entregas</h1>
        <p className="erro" role="alert">
          {erro}
        </p>
      </section>
    );
  }
  if (!entregador) return <p className="vazio">Carregando seu perfil…</p>;

  return (
    <>
      <section className="loja loja--entregador">
        <span className="restaurante__logo restaurante__logo--grande" aria-hidden>
          {ICONES[entregador.tipo_veiculo]}
        </span>
        <div>
          <h1>{entregador.nome}</h1>
          <p>
            {VEICULOS[entregador.tipo_veiculo]}
            {entregador.placa ? ` · placa ${entregador.placa}` : ""}
          </p>
          <p className="loja__selos">
            <Selo status={entregador.status} rotulo={`Conta ${STATUS_CONTA[entregador.status].toLowerCase()}`} />
            <Selo status={entregador.status_entregador} rotulo={STATUS_ENTREGADOR[entregador.status_entregador]} />
          </p>
        </div>
      </section>

      {entregador.status !== "ATIVO" ? (
        <p className="aviso">
          {entregador.status === "SUSPENSO"
            ? "Sua conta está suspensa: não é possível receber entregas."
            : "Sua conta não está ativa no momento. Entre em contato com o suporte para verificar a situação."}
        </p>
      ) : null}

      <Disponibilidade entregador={entregador} aoMudar={setEntregador} />
      <FormEntregador entregador={entregador} aoSalvar={setEntregador} />
      <ApagarConta
        descricao="Apaga o seu perfil e remove o papel no RBAC; o login deixa de funcionar. Não é possível apagar durante uma entrega."
        aoApagar={async () => {
          await apagarEntregador(entregador.id);
          navegar("/");
          await sair();
        }}
      />
    </>
  );
}

// PATCH /entregadores/{id}/status (entregador:operar).
function Disponibilidade({ entregador, aoMudar }: { entregador: Entregador; aoMudar: (e: Entregador) => void }) {
  const [enviando, setEnviando] = useState<StatusEntregador | null>(null);
  const [erro, setErro] = useState("");

  async function mudar(status: StatusEntregador) {
    setErro("");
    setEnviando(status);
    try {
      aoMudar(await alterarStatusEntregador(entregador.id, status));
    } catch (e) {
      setErro(explicarErro(e, "Não foi possível mudar a disponibilidade."));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <section className="cartao">
      <h2>Disponibilidade</h2>
      <div className="metodos" role="group" aria-label="Disponibilidade">
        {(Object.keys(STATUS_ENTREGADOR) as StatusEntregador[]).map((s) => (
          <button
            key={s}
            type="button"
            className={`metodo${entregador.status_entregador === s ? " metodo--ativo" : ""}`}
            aria-pressed={entregador.status_entregador === s}
            disabled={enviando !== null || (s !== "INATIVO" && entregador.status !== "ATIVO")}
            onClick={() => mudar(s)}
          >
            {enviando === s ? "Salvando…" : STATUS_ENTREGADOR[s]}
          </button>
        ))}
      </div>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
}

// PATCH /entregadores/{id}: CPF, senha e status não mudam por aqui.
function FormEntregador({ entregador, aoSalvar }: { entregador: Entregador; aoSalvar: (e: Entregador) => void }) {
  const [nome, setNome] = useState(entregador.nome);
  const [email, setEmail] = useState(entregador.email);
  const [telefone, setTelefone] = useState(entregador.telefone);
  const [veiculo, setVeiculo] = useState<TipoVeiculo>(entregador.tipo_veiculo);
  const [placa, setPlaca] = useState(entregador.placa ?? "");
  const [cnh, setCnh] = useState(entregador.cnh ?? "");
  const [estado, setEstado] = useState({ enviando: false, erro: "", ok: "" });
  const motorizado = veiculo !== "BICICLETA";

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setEstado({ enviando: true, erro: "", ok: "" });
    try {
      aoSalvar(
        await editarEntregador(entregador.id, {
          nome: nome.trim(),
          email: email.trim(),
          telefone: telefone.trim(),
          tipo_veiculo: veiculo,
          placa: placa.trim() || null,
          cnh: cnh.trim() || null,
        }),
      );
      setEstado({ enviando: false, erro: "", ok: "Alterações salvas." });
    } catch (err) {
      setEstado({ enviando: false, erro: explicarErro(err, "Não foi possível salvar."), ok: "" });
    }
  }

  return (
    <form className="cartao form" onSubmit={salvar}>
      <h2>Meus dados</h2>
      <p className="mudo pequeno">CPF {documento(entregador.cpf_cnpj)}</p>
      <Campo id="ent-nome" rotulo="Nome" required minLength={2} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
      <div className="par">
        <div>
          <Campo
            id="ent-email"
            rotulo="E-mail de contato"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dica="O login continua com o e-mail do cadastro."
          />
        </div>
        <div>
          <Campo id="ent-telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </div>
      </div>
      <span className="rotulo">Veículo</span>
      <div className="metodos" role="radiogroup" aria-label="Veículo">
        {(Object.keys(VEICULOS) as TipoVeiculo[]).map((v) => (
          <label key={v} className={`metodo${veiculo === v ? " metodo--ativo" : ""}`}>
            <input type="radio" name="ent-veiculo" checked={veiculo === v} onChange={() => setVeiculo(v)} />
            {VEICULOS[v]}
          </label>
        ))}
      </div>
      <div className="par">
        <div>
          <Campo id="ent-placa" rotulo="Placa" required={motorizado} placeholder="ABC1D23" maxLength={8} value={placa} onChange={(e) => setPlaca(e.target.value)} />
        </div>
        <div>
          <Campo id="ent-cnh" rotulo="CNH" required={motorizado} inputMode="numeric" maxLength={11} value={cnh} onChange={(e) => setCnh(e.target.value)} />
        </div>
      </div>
      {estado.erro ? (
        <p className="erro" role="alert">
          {estado.erro}
        </p>
      ) : estado.ok ? (
        <p className="ok" role="status">
          {estado.ok}
        </p>
      ) : null}
      <button type="submit" className="botao" disabled={estado.enviando}>
        {estado.enviando ? "Salvando…" : "Salvar dados"}
      </button>
    </form>
  );
}
