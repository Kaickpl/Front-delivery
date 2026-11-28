import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  alterarFuncionamento,
  apagarLoja,
  definirHorarios,
  editarContaLoja,
  editarInformacoesLoja,
  explicarErro,
  listarHorarios,
  obterPerfilLoja,
} from "../api";
import type { CategoriaLoja, DiaSemana, Horario, Loja, StatusFuncionamento } from "../api/types";
import { ApagarConta } from "../components/ApagarConta";
import { CamposEndereco } from "../components/CamposEndereco";
import { Campo } from "../components/Campo";
import { LogoLoja } from "../components/CartaoLoja";
import { Selo } from "../components/Selo";
import {
  categoria as infoCategoria,
  CATEGORIAS,
  deCentavos,
  deEndereco,
  DIAS,
  documento,
  FUNCIONAMENTO,
  hora,
  ORDEM_DIAS,
  paraCentavos,
  paraEndereco,
  STATUS_CONTA,
} from "../formato";
import { useSessao } from "../store";

export function MinhaLoja() {
  const { sessao, sair } = useSessao();
  const navegar = useNavigate();
  const lojaId = sessao?.contaId ?? "";
  const [loja, setLoja] = useState<Loja | null>(null);
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    // GET /lojas/{id}/perfil exige perfil:ler_proprio e que o id seja a própria conta.
    Promise.all([obterPerfilLoja(lojaId), listarHorarios(lojaId)])
      .then(([l, h]) => {
        if (!ativo) return;
        setLoja(l);
        setHorarios(h);
      })
      .catch((e) => ativo && setErro(explicarErro(e, "Não foi possível carregar a sua loja.")));
    return () => {
      ativo = false;
    };
  }, [lojaId]);

  if (erro) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Minha loja</h1>
        <p className="erro" role="alert">
          {erro}
        </p>
      </section>
    );
  }
  if (!loja || !horarios) return <p className="vazio">Carregando sua loja…</p>;

  return (
    <>
      <section className="loja" style={{ background: infoCategoria(loja.categoria).cor }}>
        <LogoLoja l={loja} grande />
        <div>
          <h1>{loja.nome}</h1>
          <p>
            {loja.razao_social} · CNPJ {documento(loja.cpf_cnpj)}
          </p>
          <p className="loja__selos">
            <Selo status={loja.status} rotulo={`Conta ${STATUS_CONTA[loja.status].toLowerCase()}`} />
            <Selo status={loja.status_funcionamento} rotulo={FUNCIONAMENTO[loja.status_funcionamento]} />
            {loja.status === "ATIVO" ? <Link to={`/loja/${loja.id}`}>Ver na vitrine</Link> : null}
          </p>
        </div>
      </section>

      {loja.status !== "ATIVO" ? (
        <p className="aviso">
          {loja.status === "SUSPENSO"
            ? "Sua conta está suspensa. A loja não aparece na vitrine e não pode abrir."
            : "Sua conta está em análise. A loja aparece na vitrine e pode abrir depois que um administrador aprovar."}
        </p>
      ) : null}

      <Funcionamento loja={loja} aoMudar={setLoja} />

      <div className="duas-colunas duas-colunas--iguais">
        <div className="coluna">
          <FormConta loja={loja} aoSalvar={setLoja} />
          <EditorHorarios lojaId={loja.id} inicial={horarios} aoSalvar={setHorarios} />
        </div>
        <FormVitrine loja={loja} aoSalvar={setLoja} />
      </div>

      <ApagarConta
        descricao="Apaga o perfil da loja e remove o papel no RBAC; o login deixa de funcionar. Feche a loja antes."
        aoApagar={async () => {
          await apagarLoja(loja.id);
          navegar("/");
          await sair();
        }}
      />
    </>
  );
}

// PATCH /lojas/{id}/status (loja:operar): só a própria loja abre e fecha.
function Funcionamento({ loja, aoMudar }: { loja: Loja; aoMudar: (l: Loja) => void }) {
  const [enviando, setEnviando] = useState<StatusFuncionamento | null>(null);
  const [erro, setErro] = useState("");

  async function mudar(status: StatusFuncionamento) {
    setErro("");
    setEnviando(status);
    try {
      aoMudar(await alterarFuncionamento(loja.id, status));
    } catch (e) {
      setErro(explicarErro(e, "Não foi possível mudar o funcionamento."));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <section className="cartao">
      <h2>Funcionamento agora</h2>
      <div className="metodos" role="group" aria-label="Funcionamento da loja">
        {(Object.keys(FUNCIONAMENTO) as StatusFuncionamento[]).map((s) => (
          <button
            key={s}
            type="button"
            className={`metodo${loja.status_funcionamento === s ? " metodo--ativo" : ""}`}
            aria-pressed={loja.status_funcionamento === s}
            disabled={enviando !== null || (s === "ABERTO" && loja.status !== "ATIVO")}
            onClick={() => mudar(s)}
          >
            {enviando === s ? "Salvando…" : FUNCIONAMENTO[s]}
          </button>
        ))}
      </div>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : (
        <p className="mudo pequeno">Lojas abertas aparecem primeiro na vitrine.</p>
      )}
    </section>
  );
}

function useSalvar() {
  const [estado, setEstado] = useState<{ enviando: boolean; erro: string; ok: string }>({ enviando: false, erro: "", ok: "" });
  async function salvar(operacao: () => Promise<void>, ok = "Alterações salvas.") {
    setEstado({ enviando: true, erro: "", ok: "" });
    try {
      await operacao();
      setEstado({ enviando: false, erro: "", ok });
    } catch (e) {
      setEstado({ enviando: false, erro: explicarErro(e, "Não foi possível salvar."), ok: "" });
    }
  }
  const mensagem = estado.erro ? (
    <p className="erro" role="alert">
      {estado.erro}
    </p>
  ) : estado.ok ? (
    <p className="ok" role="status">
      {estado.ok}
    </p>
  ) : null;
  return { ...estado, salvar, setErro: (erro: string) => setEstado({ enviando: false, erro, ok: "" }), mensagem };
}

// PATCH /lojas/{id}: dados da conta. CNPJ, senha e status não mudam por aqui.
function FormConta({ loja, aoSalvar }: { loja: Loja; aoSalvar: (l: Loja) => void }) {
  const [nome, setNome] = useState(loja.nome);
  const [razao, setRazao] = useState(loja.razao_social);
  const [email, setEmail] = useState(loja.email);
  const [telefone, setTelefone] = useState(loja.telefone);
  const { enviando, salvar, mensagem } = useSalvar();

  function enviar(e: FormEvent) {
    e.preventDefault();
    void salvar(async () =>
      aoSalvar(
        await editarContaLoja(loja.id, {
          nome: nome.trim(),
          razao_social: razao.trim(),
          email: email.trim(),
          telefone: telefone.trim(),
        }),
      ),
    );
  }

  return (
    <form className="cartao form" onSubmit={enviar}>
      <h2>Dados da conta</h2>
      <Campo id="conta-nome" rotulo="Nome da loja" required minLength={2} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo id="conta-razao" rotulo="Razão social" required minLength={2} maxLength={150} value={razao} onChange={(e) => setRazao(e.target.value)} />
      <Campo
        id="conta-email"
        rotulo="E-mail de contato"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        dica="Muda o e-mail do perfil; o login continua com o e-mail do cadastro."
      />
      <Campo id="conta-telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
      {mensagem}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar dados"}
      </button>
    </form>
  );
}

// PATCH /lojas/{id}/informacoes: o que o cliente vê na vitrine.
function FormVitrine({ loja, aoSalvar }: { loja: Loja; aoSalvar: (l: Loja) => void }) {
  const [categoria, setCategoria] = useState<CategoriaLoja | "">(loja.categoria ?? "");
  const [descricao, setDescricao] = useState(loja.descricao ?? "");
  const [urlImagem, setUrlImagem] = useState(loja.url_imagem ?? "");
  const [taxa, setTaxa] = useState(deCentavos(loja.taxa_entrega));
  const [tempoMin, setTempoMin] = useState(loja.tempo_estimado_min?.toString() ?? "");
  const [tempoMax, setTempoMax] = useState(loja.tempo_estimado_max?.toString() ?? "");
  const [endereco, setEndereco] = useState(() => deEndereco(loja.endereco));
  const { enviando, salvar, setErro, mensagem } = useSalvar();

  function enviar(e: FormEvent) {
    e.preventDefault();
    const taxaCentavos = paraCentavos(taxa || "0");
    if (taxaCentavos === null) return setErro("Taxa de entrega inválida.");
    void salvar(async () =>
      aoSalvar(
        await editarInformacoesLoja(loja.id, {
          // A categoria não volta a ficar vazia por aqui: sem escolha, o campo não vai.
          ...(categoria ? { categoria } : {}),
          descricao: descricao.trim() || null,
          url_imagem: urlImagem.trim() || null,
          taxa_entrega: taxaCentavos,
          tempo_estimado_min: tempoMin ? Number(tempoMin) : null,
          tempo_estimado_max: tempoMax ? Number(tempoMax) : null,
          endereco: paraEndereco(endereco),
        }),
      ),
    );
  }

  return (
    <form className="cartao form" onSubmit={enviar}>
      <h2>Vitrine</h2>
      <label htmlFor="vitrine-categoria">Categoria</label>
      <select id="vitrine-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaLoja | "")}>
        {categoria === "" ? <option value="">Sem categoria</option> : null}
        {CATEGORIAS.map((c) => (
          <option key={c.id} value={c.id}>
            {c.icone} {c.nome}
          </option>
        ))}
      </select>
      <label htmlFor="vitrine-descricao">Descrição</label>
      <textarea id="vitrine-descricao" rows={3} maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      <Campo id="vitrine-imagem" rotulo="Logo (URL da imagem)" type="url" maxLength={500} placeholder="https://…" value={urlImagem} onChange={(e) => setUrlImagem(e.target.value)} />
      <Campo id="vitrine-taxa" rotulo="Taxa de entrega (R$)" inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} />
      <div className="par">
        <div>
          <Campo id="vitrine-tempo-min" rotulo="Tempo mínimo (min)" type="number" min={1} value={tempoMin} onChange={(e) => setTempoMin(e.target.value)} />
        </div>
        <div>
          <Campo id="vitrine-tempo-max" rotulo="Tempo máximo (min)" type="number" min={1} value={tempoMax} onChange={(e) => setTempoMax(e.target.value)} />
        </div>
      </div>
      <CamposEndereco valor={endereco} onChange={setEndereco} />
      {mensagem}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar vitrine"}
      </button>
    </form>
  );
}

// PUT /lojas/{id}/horarios: substitui todos os horários. Um dia pode ter vários intervalos.
function EditorHorarios({ lojaId, inicial, aoSalvar }: { lojaId: string; inicial: Horario[]; aoSalvar: (h: Horario[]) => void }) {
  const [linhas, setLinhas] = useState<Horario[]>(() => inicial.map((h) => ({ ...h, abre: hora(h.abre), fecha: hora(h.fecha) })));
  const { enviando, salvar, mensagem } = useSalvar();

  const alterar = (i: number, mudanca: Partial<Horario>) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...mudanca } : l)));
  const remover = (i: number) => setLinhas((ls) => ls.filter((_, j) => j !== i));
  const adicionar = () => setLinhas((ls) => [...ls, { dia_semana: "SEGUNDA", abre: "11:00", fecha: "22:00" }]);
  const repetirPrimeiro = () => {
    const base = linhas[0];
    if (base) setLinhas(ORDEM_DIAS.map((dia) => ({ dia_semana: dia, abre: base.abre, fecha: base.fecha })));
  };

  function enviar(e: FormEvent) {
    e.preventDefault();
    const ordenadas = [...linhas].sort(
      (a, b) => ORDEM_DIAS.indexOf(a.dia_semana) - ORDEM_DIAS.indexOf(b.dia_semana) || a.abre.localeCompare(b.abre),
    );
    void salvar(async () => {
      const salvos = await definirHorarios(lojaId, ordenadas);
      setLinhas(salvos.map((h) => ({ ...h, abre: hora(h.abre), fecha: hora(h.fecha) })));
      aoSalvar(salvos);
    }, "Horários salvos.");
  }

  return (
    <form className="cartao form" onSubmit={enviar}>
      <h2>Horários</h2>
      <p className="mudo pequeno">Se a hora de fechar for menor que a de abrir, o horário passa da meia-noite.</p>
      {linhas.length === 0 ? <p className="mudo">Nenhum horário cadastrado.</p> : null}
      <ul className="horarios">
        {linhas.map((h, i) => (
          <li key={i} className="horario">
            <label className="sr" htmlFor={`dia-${i}`}>
              Dia
            </label>
            <select id={`dia-${i}`} value={h.dia_semana} onChange={(e) => alterar(i, { dia_semana: e.target.value as DiaSemana })}>
              {ORDEM_DIAS.map((d) => (
                <option key={d} value={d}>
                  {DIAS[d]}
                </option>
              ))}
            </select>
            <label className="sr" htmlFor={`abre-${i}`}>
              Abre
            </label>
            <input id={`abre-${i}`} type="time" required value={h.abre} onChange={(e) => alterar(i, { abre: e.target.value })} />
            <span aria-hidden>às</span>
            <label className="sr" htmlFor={`fecha-${i}`}>
              Fecha
            </label>
            <input id={`fecha-${i}`} type="time" required value={h.fecha} onChange={(e) => alterar(i, { fecha: e.target.value })} />
            <button type="button" className="remover" aria-label={`Remover horário de ${DIAS[h.dia_semana]}`} onClick={() => remover(i)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="acoes">
        <button type="button" className="botao botao--contorno botao--pequeno" onClick={adicionar}>
          + Horário
        </button>
        {linhas.length ? (
          <button type="button" className="botao botao--contorno botao--pequeno" onClick={repetirPrimeiro}>
            Repetir o primeiro em todos os dias
          </button>
        ) : null}
      </div>
      {mensagem}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar horários"}
      </button>
    </form>
  );
}
