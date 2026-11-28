import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  alterarStatusPerfil,
  consultarPapelConta,
  criarAdmin,
  editarPerfil,
  ErroApi,
  explicarErro,
  listarEntregadores,
  listarPerfis,
  obterEntregador,
  obterPerfil,
  obterPerfilLoja,
  removerPerfil,
} from "../api";
import type { EdicaoPerfilAdmin, Papel, PerfilAdmin, StatusConta, StatusEntregador } from "../api/types";
import { ApagarConta } from "../components/ApagarConta";
import { Campo } from "../components/Campo";
import { Selo } from "../components/Selo";
import {
  categoria,
  data,
  dataHora,
  documento,
  FUNCIONAMENTO,
  PAPEIS,
  reais,
  semPontuacao,
  STATUS_CONTA,
  STATUS_ENTREGADOR,
  VEICULOS,
} from "../formato";
import { useCarga, useEnvioIdempotente } from "../hooks";
import { useSessao } from "../store";

const LIMITE = 20;
const ICONE_TIPO: Record<Papel, string> = { CLIENTE: "🙋", LOJA: "🏪", ENTREGADOR: "🛵", ADMIN: "🛡️" };

const FILTROS_STATUS: [string, StatusConta | "", string][] = [
  ["pendentes", "PENDENTE_APROVACAO", "Em análise"],
  ["ativos", "ATIVO", "Ativas"],
  ["suspensos", "SUSPENSO", "Suspensas"],
  ["todos", "", "Todas"],
];

function MenuAdmin() {
  const { pode } = useSessao();
  return (
    <nav className="filtros" aria-label="Administração">
      <Link to="/admin" className="filtro">
        Contas
      </Link>
      {pode("entregadores:listar") ? (
        <Link to="/admin/entregadores" className="filtro">
          Entregadores
        </Link>
      ) : null}
      {pode("admins:criar") ? (
        <Link to="/admin/novo" className="filtro">
          + Novo administrador
        </Link>
      ) : null}
      {pode("rbac:gerenciar") ? (
        <Link to="/permissoes" className="filtro">
          Permissões
        </Link>
      ) : null}
    </nav>
  );
}

// ---------- GET /admin/perfis (perfis:listar) ----------
export function AdminPerfis() {
  const { sessao, pode } = useSessao();
  const [params, setParams] = useSearchParams();
  const filtro = FILTROS_STATUS.find(([chave]) => chave === params.get("status")) ?? FILTROS_STATUS[0];
  const tipo = (params.get("tipo") ?? "") as Papel | "";
  const pagina = Math.max(Number(params.get("pagina") ?? 0) || 0, 0);
  const { dados: perfis, erro: erroCarga, setDados: setPerfis } = useCarga(
    `${filtro[0]}|${tipo}|${pagina}`,
    () => listarPerfis({ status: filtro[1], tipo, skip: pagina * LIMITE, limit: LIMITE }),
    "Não foi possível carregar as contas.",
  );
  const [erroAcao, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [alterando, setAlterando] = useState<string | null>(null);
  const erro = erroCarga || erroAcao;

  function mudarFiltro(mudancas: Record<string, string>) {
    const proximo = new URLSearchParams(params);
    for (const [k, v] of Object.entries(mudancas)) {
      if (v) proximo.set(k, v);
      else proximo.delete(k);
    }
    proximo.delete("pagina");
    setParams(proximo, { replace: true });
    setAviso("");
    setErro("");
  }

  // PATCH /admin/perfis/{id}/status (perfis:alterar_status)
  async function mudarStatus(p: PerfilAdmin, status: StatusConta) {
    setAlterando(p.id);
    setErro("");
    try {
      const atualizado = await alterarStatusPerfil(p.id, status);
      setPerfis(
        (perfis ?? []).flatMap((x) => (x.id !== p.id ? [x] : filtro[1] && filtro[1] !== status ? [] : [atualizado])),
      );
      setAviso(`${p.nome}: conta ${STATUS_CONTA[status].toLowerCase()}.`);
    } catch (e) {
      setErro(explicarErro(e, "Não foi possível alterar a situação da conta."));
    } finally {
      setAlterando(null);
    }
  }

  const podeAlterar = pode("perfis:alterar_status");

  return (
    <>
      <div className="titulo-secao">
        <h1>Contas</h1>
        <MenuAdmin />
      </div>

      <div className="barra-filtros">
        <div className="filtros" role="group" aria-label="Situação">
          {FILTROS_STATUS.map(([chave, , rotulo]) => (
            <button
              key={chave}
              type="button"
              className={`filtro${filtro[0] === chave ? " filtro--ativo" : ""}`}
              aria-pressed={filtro[0] === chave}
              onClick={() => mudarFiltro({ status: chave === "pendentes" ? "" : chave })}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <label className="seletor">
          Tipo
          <select value={tipo} onChange={(e) => mudarFiltro({ tipo: e.target.value })}>
            <option value="">Todos</option>
            {(Object.keys(PAPEIS) as Papel[]).map((p) => (
              <option key={p} value={p}>
                {PAPEIS[p]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {aviso ? (
        <p className="ok" role="status">
          {aviso}
        </p>
      ) : null}
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : null}

      {perfis === null ? (
        erro ? null : <p className="vazio">Carregando contas…</p>
      ) : perfis.length === 0 ? (
        <p className="vazio">
          {filtro[0] === "pendentes" ? "Nenhum cadastro esperando aprovação." : "Nenhuma conta com esses filtros."}
        </p>
      ) : (
        <ul className="lista-perfis">
          {perfis.map((p) => {
            const proprio = p.id === sessao?.contaId;
            return (
              <li key={p.id} className="perfil-linha">
                <span className="perfil-linha__icone" aria-hidden>
                  {ICONE_TIPO[p.tipo]}
                </span>
                <Link to={`/admin/perfis/${p.id}`} className="perfil-linha__info">
                  <b>
                    {p.nome}
                    {proprio ? " (você)" : ""}
                  </b>
                  <span className="mudo">{p.email}</span>
                  <span className="mudo pequeno">
                    {PAPEIS[p.tipo]} · {documento(p.cpf_cnpj)} · desde {dataHora(p.criado_em)}
                  </span>
                </Link>
                <Selo status={p.status} rotulo={STATUS_CONTA[p.status]} />
                {podeAlterar && !proprio ? (
                  <span className="acoes">
                    {p.status !== "ATIVO" ? (
                      <button type="button" className="botao botao--pequeno" disabled={alterando === p.id} onClick={() => mudarStatus(p, "ATIVO")}>
                        {p.status === "SUSPENSO" ? "Reativar" : "Aprovar"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="botao botao--contorno botao--pequeno"
                        disabled={alterando === p.id}
                        onClick={() => mudarStatus(p, "SUSPENSO")}
                      >
                        Suspender
                      </button>
                    )}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Paginacao pagina={pagina} temMais={(perfis?.length ?? 0) === LIMITE} aoMudar={(n) => {
        const proximo = new URLSearchParams(params);
        proximo.set("pagina", String(n));
        setParams(proximo);
      }} />
    </>
  );
}

function Paginacao({ pagina, temMais, aoMudar }: { pagina: number; temMais: boolean; aoMudar: (n: number) => void }) {
  if (pagina === 0 && !temMais) return null;
  return (
    <div className="paginacao">
      <button type="button" className="botao botao--contorno botao--pequeno" disabled={pagina === 0} onClick={() => aoMudar(pagina - 1)}>
        Anterior
      </button>
      <span className="mudo">Página {pagina + 1}</span>
      <button type="button" className="botao botao--contorno botao--pequeno" disabled={!temMais} onClick={() => aoMudar(pagina + 1)}>
        Próxima
      </button>
    </div>
  );
}

// ---------- GET/PATCH/DELETE /admin/perfis/{id} ----------
export function AdminPerfil() {
  const { id = "" } = useParams();
  const { sessao, pode } = useSessao();
  const navegar = useNavigate();
  const [erroStatus, setErroStatus] = useState("");
  const [alterando, setAlterando] = useState(false);
  const proprio = id === sessao?.contaId;
  const gerenciaRbac = pode("rbac:gerenciar");
  const listaEntregadores = pode("entregadores:listar");

  const { dados, erro, setDados } = useCarga(
    `perfil:${id}:${gerenciaRbac}:${listaEntregadores}`,
    async () => {
      const perfil = await obterPerfil(id);
      // Detalhes do tipo: a loja completa (perfis:listar) e o entregador (entregadores:listar).
      // O papel no RBAC é a associação que o Auth usa ao emitir tokens.
      const [loja, entregador, papelRbac] = await Promise.all([
        perfil.tipo === "LOJA" ? obterPerfilLoja(id).catch(() => null) : null,
        perfil.tipo === "ENTREGADOR" && listaEntregadores ? obterEntregador(id).catch(() => null) : null,
        gerenciaRbac
          ? consultarPapelConta(id)
              .then((r) => PAPEIS[r.role])
              .catch((e) => (e instanceof ErroApi && e.status === 404 ? "Sem papel associado" : "Indisponível"))
          : "",
      ]);
      return { perfil, loja, entregador, papelRbac };
    },
    "Não foi possível carregar a conta.",
  );
  const perfil = dados?.perfil ?? null;
  const { loja, entregador, papelRbac } = dados ?? { loja: null, entregador: null, papelRbac: "" };
  const setPerfil = (p: PerfilAdmin) => dados && setDados({ ...dados, perfil: p });

  if (erro) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Conta</h1>
        <p className="erro" role="alert">
          {erro}
        </p>
        <Link to="/admin" className="botao">
          Voltar às contas
        </Link>
      </section>
    );
  }
  if (!perfil) return <p className="vazio">Carregando conta…</p>;

  async function mudarStatus(status: StatusConta) {
    setAlterando(true);
    setErroStatus("");
    try {
      setPerfil(await alterarStatusPerfil(id, status));
    } catch (e) {
      setErroStatus(explicarErro(e, "Não foi possível alterar a situação."));
    } finally {
      setAlterando(false);
    }
  }

  return (
    <>
      <div className="titulo-secao">
        <h1>
          <span aria-hidden>{ICONE_TIPO[perfil.tipo]}</span> {perfil.nome}
        </h1>
        <MenuAdmin />
      </div>

      <div className="duas-colunas">
        <div className="coluna">
          <section className="cartao">
            <h2>Cadastro</h2>
            <dl className="dados">
              <div>
                <dt>Tipo</dt>
                <dd>{PAPEIS[perfil.tipo]}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{perfil.email}</dd>
              </div>
              <div>
                <dt>Telefone</dt>
                <dd>{perfil.telefone}</dd>
              </div>
              <div>
                <dt>CPF/CNPJ</dt>
                <dd>{documento(perfil.cpf_cnpj)}</dd>
              </div>
              {perfil.tipo !== "LOJA" ? (
                <div>
                  <dt>Nascimento</dt>
                  <dd>{perfil.data_nascimento ? `${data(perfil.data_nascimento)} (${perfil.idade} anos)` : "Não informado"}</dd>
                </div>
              ) : null}
              <div>
                <dt>ID da conta</dt>
                <dd className="mono">{perfil.id}</dd>
              </div>
              {gerenciaRbac ? (
                <div>
                  <dt>Papel no RBAC</dt>
                  <dd>{papelRbac || "…"}</dd>
                </div>
              ) : null}
              <div>
                <dt>Criada em</dt>
                <dd>{dataHora(perfil.criado_em)}</dd>
              </div>
              <div>
                <dt>Atualizada em</dt>
                <dd>{dataHora(perfil.atualizado_em)}</dd>
              </div>
            </dl>
          </section>

          {loja ? (
            <section className="cartao">
              <h2>Loja</h2>
              <dl className="dados">
                <div>
                  <dt>Razão social</dt>
                  <dd>{loja.razao_social}</dd>
                </div>
                <div>
                  <dt>Categoria</dt>
                  <dd>
                    {categoria(loja.categoria).icone} {categoria(loja.categoria).nome}
                  </dd>
                </div>
                <div>
                  <dt>Funcionamento</dt>
                  <dd>
                    <Selo status={loja.status_funcionamento} rotulo={FUNCIONAMENTO[loja.status_funcionamento]} />
                  </dd>
                </div>
                <div>
                  <dt>Entrega</dt>
                  <dd>{loja.taxa_entrega === 0 ? "Grátis" : reais(loja.taxa_entrega)}</dd>
                </div>
                <div>
                  <dt>Endereço</dt>
                  <dd>
                    {loja.endereco.logradouro}, {loja.endereco.numero} · {loja.endereco.bairro} · {loja.endereco.cidade}/
                    {loja.endereco.uf}
                  </dd>
                </div>
              </dl>
              <Link to={`/loja/${loja.id}`}>Ver na vitrine</Link>
            </section>
          ) : null}

          {entregador ? (
            <section className="cartao">
              <h2>Entregador</h2>
              <dl className="dados">
                <div>
                  <dt>Veículo</dt>
                  <dd>{VEICULOS[entregador.tipo_veiculo]}</dd>
                </div>
                <div>
                  <dt>Placa</dt>
                  <dd>{entregador.placa ?? "—"}</dd>
                </div>
                <div>
                  <dt>CNH</dt>
                  <dd>{entregador.cnh ?? "—"}</dd>
                </div>
                <div>
                  <dt>Agora</dt>
                  <dd>
                    <Selo status={entregador.status_entregador} rotulo={STATUS_ENTREGADOR[entregador.status_entregador]} />
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}

          {pode("perfis:editar_qualquer") ? <FormPerfil perfil={perfil} aoSalvar={setPerfil} /> : null}
        </div>

        <aside className="coluna">
          <section className="cartao">
            <h2>Situação</h2>
            <p>
              <Selo status={perfil.status} rotulo={STATUS_CONTA[perfil.status]} />
            </p>
            <p className="mudo pequeno">
              Só contas ativas recebem tokens. Suspender fecha a loja ou deixa o entregador offline.
            </p>
            {pode("perfis:alterar_status") && !proprio ? (
              <div className="acoes">
                {perfil.status !== "ATIVO" ? (
                  <button type="button" className="botao" disabled={alterando} onClick={() => mudarStatus("ATIVO")}>
                    {perfil.status === "SUSPENSO" ? "Reativar" : "Aprovar"}
                  </button>
                ) : null}
                {perfil.status !== "SUSPENSO" ? (
                  <button type="button" className="botao botao--contorno" disabled={alterando} onClick={() => mudarStatus("SUSPENSO")}>
                    Suspender
                  </button>
                ) : null}
                {perfil.status !== "PENDENTE_APROVACAO" ? (
                  <button
                    type="button"
                    className="botao botao--contorno"
                    disabled={alterando}
                    onClick={() => mudarStatus("PENDENTE_APROVACAO")}
                  >
                    Voltar para análise
                  </button>
                ) : null}
              </div>
            ) : proprio ? (
              <p className="mudo">Você não pode alterar a situação da própria conta.</p>
            ) : null}
            {erroStatus ? (
              <p className="erro" role="alert">
                {erroStatus}
              </p>
            ) : null}
          </section>

          {pode("perfis:remover_qualquer") && !proprio ? (
            <ApagarConta
              titulo="Remover conta"
              rotulo="Remover conta"
              descricao="Apaga o perfil e o papel no RBAC. Os tokens da conta deixam de ser aceitos."
              aoApagar={async () => {
                await removerPerfil(id);
                navegar("/admin?status=todos", { replace: true });
              }}
            />
          ) : null}
        </aside>
      </div>
    </>
  );
}

// PATCH /admin/perfis/{id} (perfis:editar_qualquer): só os campos alterados.
function FormPerfil({ perfil, aoSalvar }: { perfil: PerfilAdmin; aoSalvar: (p: PerfilAdmin) => void }) {
  const [nome, setNome] = useState(perfil.nome);
  const [email, setEmail] = useState(perfil.email);
  const [telefone, setTelefone] = useState(perfil.telefone);
  const [nascimento, setNascimento] = useState(perfil.data_nascimento ?? "");
  const [estado, setEstado] = useState({ enviando: false, erro: "", ok: "" });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const mudancas: EdicaoPerfilAdmin = {};
    if (nome.trim() !== perfil.nome) mudancas.nome = nome.trim();
    if (email.trim() !== perfil.email) mudancas.email = email.trim();
    if (telefone.trim() !== perfil.telefone) mudancas.telefone = telefone.trim();
    if (nascimento && nascimento !== perfil.data_nascimento) mudancas.data_nascimento = nascimento;
    if (Object.keys(mudancas).length === 0) {
      setEstado({ enviando: false, erro: "", ok: "Nada mudou." });
      return;
    }
    setEstado({ enviando: true, erro: "", ok: "" });
    try {
      aoSalvar(await editarPerfil(perfil.id, mudancas));
      setEstado({ enviando: false, erro: "", ok: "Alterações salvas." });
    } catch (err) {
      setEstado({ enviando: false, erro: explicarErro(err, "Não foi possível salvar."), ok: "" });
    }
  }

  return (
    <form className="cartao form" onSubmit={salvar}>
      <h2>Editar cadastro</h2>
      <Campo id="adm-nome" rotulo="Nome" required minLength={2} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
      <div className="par">
        <div>
          <Campo id="adm-email" rotulo="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Campo id="adm-telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </div>
      </div>
      {perfil.tipo !== "LOJA" ? (
        <Campo id="adm-nascimento" rotulo="Data de nascimento" type="date" value={nascimento} onChange={(e) => setNascimento(e.target.value)} dica="É preciso ter 18 anos ou mais." />
      ) : null}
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
        {estado.enviando ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}

// ---------- POST /admin/admins (admins:criar) ----------
export function AdminNovo() {
  const [nome, setNome] = useState("");
  const [documentoAdmin, setDocumento] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [criado, setCriado] = useState<PerfilAdmin | null>(null);
  const { erro, setErro, enviando, enviar } = useEnvioIdempotente("cadastro.admin");

  async function cadastrar(e: FormEvent) {
    e.preventDefault();
    if (senha !== confirmacao) return setErro("As senhas não são iguais.");
    const r = await enviar(
      {
        nome: nome.trim(),
        cpf_cnpj: semPontuacao(documentoAdmin),
        email: email.trim(),
        telefone: telefone.trim(),
        data_nascimento: nascimento,
        senha,
      },
      criarAdmin,
    );
    if (r) setCriado(r);
  }

  if (criado) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Administrador criado</h1>
        <p>
          <b>{criado.nome}</b> ({criado.email}) já está <span className="selo selo--ok">Ativa</span> e pode entrar.
        </p>
        <Link to={`/admin/perfis/${criado.id}`} className="botao">
          Ver conta
        </Link>
        <Link to="/admin" className="botao botao--contorno">
          Voltar às contas
        </Link>
      </section>
    );
  }

  return (
    <section className="cartao cartao--medio">
      <h1>Novo administrador</h1>
      <p className="mudo">A conta de administrador nasce ativa. Use dados reais de quem vai administrar a plataforma.</p>
      <form className="form" onSubmit={cadastrar}>
        <Campo id="novo-nome" rotulo="Nome completo" required minLength={2} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
        <div className="par">
          <div>
            <Campo id="novo-documento" rotulo="CPF ou CNPJ" required maxLength={18} value={documentoAdmin} onChange={(e) => setDocumento(e.target.value)} />
          </div>
          <div>
            <Campo id="novo-nascimento" rotulo="Data de nascimento" type="date" required value={nascimento} onChange={(e) => setNascimento(e.target.value)} />
          </div>
        </div>
        <div className="par">
          <div>
            <Campo id="novo-email" rotulo="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Campo id="novo-telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          </div>
        </div>
        <div className="par">
          <div>
            <Campo id="novo-senha" rotulo="Senha" type="password" required minLength={6} maxLength={30} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <div>
            <Campo id="novo-confirmacao" rotulo="Confirme a senha" type="password" required autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
          </div>
        </div>
        {erro ? (
          <p className="erro" role="alert">
            {erro}
          </p>
        ) : null}
        <button type="submit" className="botao botao--grande" disabled={enviando}>
          {enviando ? "Criando…" : "Criar administrador"}
        </button>
      </form>
    </section>
  );
}

// ---------- GET /entregadores e /entregadores/status/{status} (entregadores:listar) ----------
const FILTROS_ENTREGADOR: [StatusEntregador | "", string][] = [
  ["", "Todos"],
  ["DISPONIVEL", "Disponíveis"],
  ["OCUPADO", "Em entrega"],
  ["INATIVO", "Offline"],
];

export function AdminEntregadores() {
  const [status, setStatus] = useState<StatusEntregador | "">("");
  const [pagina, setPagina] = useState(0);
  const { dados: entregadores, erro } = useCarga(
    `${status}|${pagina}`,
    () => listarEntregadores(status, pagina * LIMITE, LIMITE),
    "Não foi possível carregar os entregadores.",
  );

  return (
    <>
      <div className="titulo-secao">
        <h1>Entregadores</h1>
        <MenuAdmin />
      </div>
      <div className="filtros" role="group" aria-label="Disponibilidade">
        {FILTROS_ENTREGADOR.map(([valor, rotulo]) => (
          <button
            key={rotulo}
            type="button"
            className={`filtro${status === valor ? " filtro--ativo" : ""}`}
            aria-pressed={status === valor}
            onClick={() => {
              setStatus(valor);
              setPagina(0);
            }}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : entregadores === null ? (
        <p className="vazio">Carregando entregadores…</p>
      ) : entregadores.length === 0 ? (
        <p className="vazio">Nenhum entregador com esse filtro.</p>
      ) : (
        <ul className="lista-perfis">
          {entregadores.map((e) => (
            <li key={e.id} className="perfil-linha">
              <span className="perfil-linha__icone" aria-hidden>
                {e.tipo_veiculo === "BICICLETA" ? "🚲" : e.tipo_veiculo === "CARRO" ? "🚗" : "🛵"}
              </span>
              <Link to={`/admin/perfis/${e.id}`} className="perfil-linha__info">
                <b>{e.nome}</b>
                <span className="mudo">
                  {VEICULOS[e.tipo_veiculo]}
                  {e.placa ? ` · ${e.placa}` : ""} · {e.telefone}
                </span>
              </Link>
              <Selo status={e.status} rotulo={STATUS_CONTA[e.status]} />
              <Selo status={e.status_entregador} rotulo={STATUS_ENTREGADOR[e.status_entregador]} />
            </li>
          ))}
        </ul>
      )}
      <Paginacao pagina={pagina} temMais={(entregadores?.length ?? 0) === LIMITE} aoMudar={setPagina} />
    </>
  );
}
