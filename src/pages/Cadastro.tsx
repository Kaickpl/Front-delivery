import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { cadastrarCliente, cadastrarEntregador, cadastrarLoja } from "../api";
import type { CategoriaLoja, StatusConta, TipoVeiculo } from "../api/types";
import { CamposEndereco } from "../components/CamposEndereco";
import { Campo } from "../components/Campo";
import { Selo } from "../components/Selo";
import { CATEGORIAS, enderecoVazio, paraCentavos, paraEndereco, semPontuacao, STATUS_CONTA, VEICULOS } from "../formato";
import { useEnvioIdempotente } from "../hooks";

type Tipo = "cliente" | "loja" | "entregador";

const TIPOS: { id: Tipo; rotulo: string; icone: string }[] = [
  { id: "cliente", rotulo: "Cliente", icone: "🙋" },
  { id: "loja", rotulo: "Loja", icone: "🏪" },
  { id: "entregador", rotulo: "Entregador", icone: "🛵" },
];

interface Criado {
  tipo: Tipo;
  nome: string;
  email: string;
  status: StatusConta;
}

export function Cadastro() {
  const [params, setParams] = useSearchParams();
  const tipo = TIPOS.find((t) => t.id === params.get("tipo"))?.id ?? "cliente";
  const [criado, setCriado] = useState<Criado | null>(null);

  if (criado) {
    return (
      <section className="cartao cartao--estreito">
        <h1>{criado.status === "ATIVO" ? "Conta criada!" : "Cadastro recebido!"}</h1>
        <p>
          Obrigado, <b>{criado.nome}</b>. A conta de {criado.tipo} de <b>{criado.email}</b> foi criada e está{" "}
          <Selo status={criado.status} rotulo={STATUS_CONTA[criado.status]} />.
        </p>
        <p className="mudo">
          {criado.status === "ATIVO"
            ? "Os documentos foram validados. Você já pode entrar com o e-mail e a senha que escolheu."
            : "Sua conta ainda não está ativa. Entre em contato com o suporte para verificar a situação."}
        </p>
        <Link to="/entrar" className="botao">
          {criado.status === "ATIVO" ? "Entrar agora" : "Ir para o login"}
        </Link>
        <Link to="/" className="botao botao--contorno">
          Ver lojas
        </Link>
      </section>
    );
  }

  return (
    <section className="cartao cartao--medio">
      <h1>Criar conta</h1>
      <div className="filtros" role="tablist" aria-label="Tipo de conta">
        {TIPOS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tipo === t.id}
            className={`filtro${tipo === t.id ? " filtro--ativo" : ""}`}
            onClick={() => setParams({ tipo: t.id }, { replace: true })}
          >
            <span aria-hidden>{t.icone}</span> {t.rotulo}
          </button>
        ))}
      </div>
      {tipo === "cliente" ? <FormCliente aoCriar={setCriado} /> : null}
      {tipo === "loja" ? <FormLoja aoCriar={setCriado} /> : null}
      {tipo === "entregador" ? <FormEntregador aoCriar={setCriado} /> : null}
      <p className="mudo pequeno">
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </section>
  );
}

// ---------- Dados de acesso, comuns aos três cadastros ----------
interface Acesso {
  nome: string;
  email: string;
  telefone: string;
  senha: string;
  confirmacao: string;
}
const acessoVazio: Acesso = { nome: "", email: "", telefone: "", senha: "", confirmacao: "" };

function dataMaximaPara18Anos(): string {
  const hoje = new Date();
  const limite = new Date(hoje.getFullYear() - 18, hoje.getMonth(), hoje.getDate());
  const ano = String(limite.getFullYear());
  const mes = String(limite.getMonth() + 1).padStart(2, "0");
  const dia = String(limite.getDate()).padStart(2, "0");
  return ano + "-" + mes + "-" + dia;
}



function CamposAcesso({ valor, onChange, rotuloNome = "Nome completo" }: { valor: Acesso; onChange: (a: Acesso) => void; rotuloNome?: string }) {
  const campo = (k: keyof Acesso) => (e: { target: { value: string } }) => onChange({ ...valor, [k]: e.target.value });
  return (
    <>
      <Campo id="nome" rotulo={rotuloNome} required minLength={2} maxLength={150} autoComplete="name" value={valor.nome} onChange={campo("nome")} />
      <div className="par">
        <div>
          <Campo id="email" rotulo="E-mail" type="email" required autoComplete="email" value={valor.email} onChange={campo("email")} />
        </div>
        <div>
          <Campo id="telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} autoComplete="tel" placeholder="(87) 99999-0000" value={valor.telefone} onChange={campo("telefone")} />
        </div>
      </div>
      <div className="par">
        <div>
          <Campo id="senha" rotulo="Senha" type="password" required minLength={6} maxLength={30} autoComplete="new-password" dica="De 6 a 30 caracteres." value={valor.senha} onChange={campo("senha")} />
        </div>
        <div>
          <Campo id="confirmacao" rotulo="Confirme a senha" type="password" required autoComplete="new-password" value={valor.confirmacao} onChange={campo("confirmacao")} />
        </div>
      </div>
    </>
  );
}

const senhaConfere = (a: Acesso) => (a.senha === a.confirmacao ? "" : "As senhas não são iguais.");

function Rodape({ erro, enviando, rotulo }: { erro: string; enviando: boolean; rotulo: string }) {
  return (
    <>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : null}
      <button type="submit" className="botao botao--grande" disabled={enviando}>
        {enviando ? "Enviando…" : rotulo}
      </button>
    </>
  );
}

// ---------- Cliente: POST /clientes ----------
function FormCliente({ aoCriar }: { aoCriar: (c: Criado) => void }) {
  const [acesso, setAcesso] = useState(acessoVazio);
  const [cpf, setCpf] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [comEndereco, setComEndereco] = useState(false);
  const [endereco, setEndereco] = useState(enderecoVazio);
  const { erro, setErro, enviando, enviar } = useEnvioIdempotente("cadastro.cliente");

  async function cadastrar(e: FormEvent) {
    e.preventDefault();
    const problema = senhaConfere(acesso);
    if (problema) return setErro(problema);
    const r = await enviar(
      {
        nome: acesso.nome.trim(),
        cpf: semPontuacao(cpf),
        data_nascimento: dataNascimento,
        email: acesso.email.trim(),
        telefone: acesso.telefone.trim(),
        senha: acesso.senha,
        endereco: comEndereco ? paraEndereco(endereco) : null,
      },
      cadastrarCliente,
    );
    if (r) aoCriar({ tipo: "cliente", nome: r.nome, email: r.email, status: r.status });
  }

  return (
    <form className="form" onSubmit={cadastrar}>
      <CamposAcesso valor={acesso} onChange={setAcesso} />
      <Campo id="cpf" rotulo="CPF" required inputMode="numeric" placeholder="000.000.000-00" maxLength={14} value={cpf} onChange={(e) => setCpf(e.target.value)} />
      <Campo id="cliente-data-nascimento" rotulo="Data de nascimento" type="date" required max={dataMaximaPara18Anos()} dica="É preciso ter pelo menos 18 anos." value={dataNascimento} onChange={(e) => setDataNascimento(e.target.value)} />
      <label className="alternar">
        <input type="checkbox" checked={comEndereco} onChange={(e) => setComEndereco(e.target.checked)} />
        Informar endereço de entrega agora
      </label>
      {comEndereco ? <CamposEndereco valor={endereco} onChange={setEndereco} /> : null}
      <Rodape erro={erro} enviando={enviando} rotulo="Criar conta de cliente" />
    </form>
  );
}

// ---------- Loja: POST /lojas ----------
function FormLoja({ aoCriar }: { aoCriar: (c: Criado) => void }) {
  const [acesso, setAcesso] = useState(acessoVazio);
  const [cnpj, setCnpj] = useState("");
  const [razaoSocial, setRazaoSocial] = useState("");
  const [categoria, setCategoria] = useState<CategoriaLoja | "">("");
  const [descricao, setDescricao] = useState("");
  const [urlImagem, setUrlImagem] = useState("");
  const [taxa, setTaxa] = useState("0,00");
  const [tempoMin, setTempoMin] = useState("");
  const [tempoMax, setTempoMax] = useState("");
  const [endereco, setEndereco] = useState(enderecoVazio);
  const { erro, setErro, enviando, enviar } = useEnvioIdempotente("cadastro.loja");

  async function cadastrar(e: FormEvent) {
    e.preventDefault();
    const taxaCentavos = paraCentavos(taxa || "0");
    const problema =
      senhaConfere(acesso) ||
      (taxaCentavos === null ? "Taxa de entrega inválida." : "") ||
      (tempoMin && tempoMax && Number(tempoMax) < Number(tempoMin) ? "O tempo máximo não pode ser menor que o mínimo." : "");
    if (problema) return setErro(problema);
    const r = await enviar(
      {
        nome: acesso.nome.trim(),
        razao_social: razaoSocial.trim(),
        cpf_cnpj: semPontuacao(cnpj),
        email: acesso.email.trim(),
        telefone: acesso.telefone.trim(),
        senha: acesso.senha,
        categoria: categoria || null,
        descricao: descricao.trim() || null,
        url_imagem: urlImagem.trim() || null,
        taxa_entrega: taxaCentavos ?? 0,
        tempo_estimado_min: tempoMin ? Number(tempoMin) : null,
        tempo_estimado_max: tempoMax ? Number(tempoMax) : null,
        endereco: paraEndereco(endereco),
      },
      cadastrarLoja,
    );
    if (r) aoCriar({ tipo: "loja", nome: r.nome, email: r.email, status: r.status });
  }

  return (
    <form className="form" onSubmit={cadastrar}>
      <fieldset className="form grupo">
        <legend>Conta da loja</legend>
        <CamposAcesso valor={acesso} onChange={setAcesso} rotuloNome="Nome da loja (o que o cliente vê)" />
        <div className="par">
          <div>
            <Campo id="razao" rotulo="Razão social" required minLength={2} maxLength={150} value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} />
          </div>
          <div>
            <Campo id="cnpj" rotulo="CNPJ" required placeholder="00.000.000/0000-00" maxLength={18} value={cnpj} onChange={(e) => setCnpj(e.target.value)} />
          </div>
        </div>
      </fieldset>

      <fieldset className="form grupo">
        <legend>Vitrine</legend>
        <label htmlFor="categoria">Categoria</label>
        <select id="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaLoja | "")}>
          <option value="">Definir depois</option>
          {CATEGORIAS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icone} {c.nome}
            </option>
          ))}
        </select>
        <label htmlFor="descricao">Descrição</label>
        <textarea id="descricao" rows={3} maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        <Campo id="url-imagem" rotulo="Logo (URL da imagem)" type="url" maxLength={500} placeholder="https://…" value={urlImagem} onChange={(e) => setUrlImagem(e.target.value)} />
        <Campo id="taxa" rotulo="Taxa de entrega (R$)" inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} />
        <div className="par">
          <div>
            <Campo id="tempo-min" rotulo="Tempo mínimo (min)" type="number" min={1} value={tempoMin} onChange={(e) => setTempoMin(e.target.value)} />
          </div>
          <div>
            <Campo id="tempo-max" rotulo="Tempo máximo (min)" type="number" min={1} value={tempoMax} onChange={(e) => setTempoMax(e.target.value)} />
          </div>
        </div>
      </fieldset>

      <CamposEndereco valor={endereco} onChange={setEndereco} />
      <Rodape erro={erro} enviando={enviando} rotulo="Cadastrar loja" />
    </form>
  );
}

// ---------- Entregador: POST /entregadores ----------
function FormEntregador({ aoCriar }: { aoCriar: (c: Criado) => void }) {
  const [acesso, setAcesso] = useState(acessoVazio);
  const [cpf, setCpf] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [veiculo, setVeiculo] = useState<TipoVeiculo>("MOTO");
  const [placa, setPlaca] = useState("");
  const [cnh, setCnh] = useState("");
  const { erro, setErro, enviando, enviar } = useEnvioIdempotente("cadastro.entregador");
  const motorizado = veiculo !== "BICICLETA";

  async function cadastrar(e: FormEvent) {
    e.preventDefault();
    const problema = senhaConfere(acesso);
    if (problema) return setErro(problema);
    const r = await enviar(
      {
        nome: acesso.nome.trim(),
        cpf_cnpj: semPontuacao(cpf),
        data_nascimento: dataNascimento,
        email: acesso.email.trim(),
        telefone: acesso.telefone.trim(),
        senha: acesso.senha,
        tipo_veiculo: veiculo,
        placa: motorizado ? semPontuacao(placa) || null : null,
        cnh: motorizado ? semPontuacao(cnh) || null : null,
      },
      cadastrarEntregador,
    );
    if (r) aoCriar({ tipo: "entregador", nome: r.nome, email: r.email, status: r.status });
  }

  return (
    <form className="form" onSubmit={cadastrar}>
      <CamposAcesso valor={acesso} onChange={setAcesso} />
      <Campo id="cpf" rotulo="CPF" required inputMode="numeric" placeholder="000.000.000-00" maxLength={14} value={cpf} onChange={(e) => setCpf(e.target.value)} />
      <Campo id="entregador-data-nascimento" rotulo="Data de nascimento" type="date" required max={dataMaximaPara18Anos()} dica="É preciso ter pelo menos 18 anos." value={dataNascimento} onChange={(e) => setDataNascimento(e.target.value)} />
      <span className="rotulo">Veículo</span>
      <div className="metodos" role="radiogroup" aria-label="Veículo">
        {(Object.keys(VEICULOS) as TipoVeiculo[]).map((v) => (
          <label key={v} className={`metodo${veiculo === v ? " metodo--ativo" : ""}`}>
            <input type="radio" name="veiculo" checked={veiculo === v} onChange={() => setVeiculo(v)} />
            {VEICULOS[v]}
          </label>
        ))}
      </div>
      {motorizado ? (
        <div className="par">
          <div>
            <Campo id="placa" rotulo="Placa" required placeholder="ABC1D23" maxLength={8} value={placa} onChange={(e) => setPlaca(e.target.value)} />
          </div>
          <div>
            <Campo id="cnh" rotulo="Número da CNH" required inputMode="numeric" placeholder="11 dígitos" maxLength={11} dica="O número de registro, que aparece na própria CNH." value={cnh} onChange={(e) => setCnh(e.target.value)} />
          </div>
        </div>
      ) : (
        <p className="mudo">De bicicleta não é preciso informar placa nem CNH.</p>
      )}
      <Rodape erro={erro} enviando={enviando} rotulo="Cadastrar como entregador" />
    </form>
  );
}
