import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  concederPermissao,
  explicarErro,
  listarAuditoria,
  listarCatalogoPermissoes,
  listarPapeis,
  recarregarPermissoes,
  removerPermissao,
} from "../api";
import type { Papel, PapelPermissoes, PermissaoCatalogo, RegistroAuditoria } from "../api/types";
import { dataHora, PAPEIS } from "../formato";
import { useCarga } from "../hooks";
import { useSessao } from "../store";

const ORDEM_PAPEIS = Object.keys(PAPEIS) as Papel[];
const GESTAO = "rbac:gerenciar";

// Rotas de gestão do RBAC: todas exigem rbac:gerenciar.
export function Permissoes() {
  const { sessao } = useSessao();
  const [catalogo, setCatalogo] = useState<PermissaoCatalogo[] | null>(null);
  const [papeis, setPapeis] = useState<PapelPermissoes[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [alterando, setAlterando] = useState("");
  const [versaoAuditoria, setVersaoAuditoria] = useState(0);

  useEffect(() => {
    let ativo = true;
    Promise.all([listarCatalogoPermissoes(), listarPapeis()])
      .then(([c, p]) => {
        if (!ativo) return;
        setCatalogo(c);
        setPapeis(p);
      })
      .catch((e) => ativo && setErro(explicarErro(e, "Não foi possível carregar as permissões.")));
    return () => {
      ativo = false;
    };
  }, []);

  const tem = (papel: Papel, permissao: string) => !!papeis.find((p) => p.papel === papel)?.permissoes.includes(permissao);

  // PUT ou DELETE /v1/papeis/{papel}/permissoes/{permissao}: vale na próxima requisição.
  async function alternar(papel: Papel, permissao: string) {
    const concedida = tem(papel, permissao);
    setAlterando(`${papel}|${permissao}`);
    setErro("");
    setAviso("");
    try {
      const r = concedida ? await removerPermissao(papel, permissao) : await concederPermissao(papel, permissao);
      setPapeis((ps) => ps.map((p) => (p.papel === papel ? r : p)));
      setAviso(`${permissao} ${concedida ? "removida de" : "concedida a"} ${PAPEIS[papel]}.`);
      setVersaoAuditoria((v) => v + 1);
      if (papel === sessao?.papel) await recarregarPermissoes();
    } catch (e) {
      setErro(explicarErro(e, "Não foi possível alterar a permissão."));
    } finally {
      setAlterando("");
    }
  }

  return (
    <>
      <div className="titulo-secao">
        <h1>Permissões</h1>
        <nav className="filtros" aria-label="Administração">
          <Link to="/admin" className="filtro">
            Contas
          </Link>
        </nav>
      </div>
      <p className="mudo">
        Os papéis acompanham o tipo de cada perfil. O que muda é o que cada papel pode fazer. Permissões terminadas em{" "}
        <code>_proprio</code> só valem para o recurso da própria conta.
      </p>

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

      {catalogo === null ? (
        erro ? null : <p className="vazio">Carregando permissões…</p>
      ) : (
        <div className="cartao rolagem">
          <table className="matriz">
            <thead>
              <tr>
                <th scope="col">Permissão</th>
                {ORDEM_PAPEIS.map((p) => (
                  <th key={p} scope="col">
                    {PAPEIS[p]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {catalogo.map((c) => (
                <tr key={c.codigo}>
                  <th scope="row">
                    <span className="mono">{c.codigo}</span>
                    <span className="mudo pequeno">{c.descricao}</span>
                  </th>
                  {ORDEM_PAPEIS.map((papel) => {
                    const bloqueada = papel === "ADMIN" && c.codigo === GESTAO;
                    return (
                      <td key={papel}>
                        <input
                          type="checkbox"
                          aria-label={`${c.codigo} para ${PAPEIS[papel]}`}
                          title={bloqueada ? "rbac:gerenciar não pode sair do papel Administrador" : undefined}
                          checked={tem(papel, c.codigo)}
                          disabled={bloqueada || alterando !== ""}
                          onChange={() => alternar(papel, c.codigo)}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {catalogo ? <Auditoria catalogo={catalogo} versao={versaoAuditoria} /> : null}
    </>
  );
}

const ACOES: Record<RegistroAuditoria["acao"], string> = {
  PERMISSAO_CONCEDIDA: "Permissão concedida",
  PERMISSAO_REMOVIDA: "Permissão removida",
  PAPEL_ASSOCIADO: "Papel associado",
  PAPEL_REMOVIDO: "Papel removido",
};

const LIMITE = 25;

// GET /v1/auditoria: mais recentes primeiro.
function Auditoria({ catalogo, versao }: { catalogo: PermissaoCatalogo[]; versao: number }) {
  const { sessao } = useSessao();
  const [papel, setPapel] = useState<Papel | "">("");
  const [permissao, setPermissao] = useState("");
  const { dados, erro: erroCarga, setDados } = useCarga(
    `${papel}|${permissao}|${versao}`,
    () => listarAuditoria({ papel, permissao, limit: LIMITE }).then((r) => ({ registros: r, temMais: r.length === LIMITE })),
    "Não foi possível carregar a auditoria.",
  );
  const [erroMais, setErroMais] = useState("");
  const registros = dados?.registros ?? null;
  const erro = erroCarga || erroMais;

  async function carregarMais() {
    if (!registros) return;
    setErroMais("");
    try {
      const r = await listarAuditoria({ papel, permissao, skip: registros.length, limit: LIMITE });
      setDados({ registros: [...registros, ...r], temMais: r.length === LIMITE });
    } catch (e) {
      setErroMais(explicarErro(e, "Não foi possível carregar mais registros."));
    }
  }

  const ator = (a: string) =>
    a === sessao?.contaId ? "Você" : a === "servico:perfis" ? "Serviço de Perfis" : <Link to={`/admin/perfis/${a}`}>Administrador</Link>;

  return (
    <section className="cartao">
      <div className="titulo-secao">
        <h2>Auditoria</h2>
        <div className="barra-filtros">
          <label className="seletor">
            Papel
            <select value={papel} onChange={(e) => setPapel(e.target.value as Papel | "")}>
              <option value="">Todos</option>
              {ORDEM_PAPEIS.map((p) => (
                <option key={p} value={p}>
                  {PAPEIS[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="seletor">
            Permissão
            <select value={permissao} onChange={(e) => setPermissao(e.target.value)}>
              <option value="">Todas</option>
              {catalogo.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.codigo}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {erro ? (
        <p className="erro" role="alert">
          {erro}
        </p>
      ) : registros === null ? (
        <p className="mudo">Carregando…</p>
      ) : registros.length === 0 ? (
        <p className="mudo">Nenhum registro.</p>
      ) : (
        <ul className="linhas">
          {registros.map((r) => (
            <li key={r.id} className="linha linha--auditoria">
              <span className="mudo pequeno">{dataHora(r.ocorrido_em)}</span>
              <span>
                <b>{ACOES[r.acao]}</b>
                {r.permissao ? (
                  <>
                    {" "}
                    · <span className="mono">{r.permissao}</span>
                  </>
                ) : null}
                {r.papel ? ` · ${PAPEIS[r.papel]}` : ""}
                {r.conta_id ? (
                  <>
                    {" "}
                    · conta <Link to={`/admin/perfis/${r.conta_id}`} className="mono">{r.conta_id.slice(0, 8)}</Link>
                  </>
                ) : null}
              </span>
              <span className="mudo pequeno">por {ator(r.ator)}</span>
            </li>
          ))}
        </ul>
      )}
      {dados?.temMais ? (
        <button type="button" className="botao botao--contorno botao--pequeno" onClick={carregarMais}>
          Carregar mais
        </button>
      ) : null}
    </section>
  );
}
