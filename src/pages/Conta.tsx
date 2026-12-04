import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CATALOGO_URL_ENTRADA_SSO } from "../catalogo";
import {
  apagarCliente,
  editarCliente,
  explicarErro,
  obterCliente,
  obterEntregador,
  obterPerfil,
  obterPerfilLoja,
  recarregarPermissoes,
} from "../api";
import type { Cliente, StatusConta } from "../api/types";
import { ApagarConta } from "../components/ApagarConta";
import { CamposEndereco } from "../components/CamposEndereco";
import { Campo } from "../components/Campo";
import { Selo } from "../components/Selo";
import { data, dataHora, deEndereco, documento, enderecoEmLinha, enderecoVazio, PAPEIS, paraEndereco, STATUS_CONTA } from "../formato";
import { useCarga } from "../hooks";
import { useSessao } from "../store";

interface Resumo {
  nome: string;
  email: string;
  telefone: string;
  cpf_cnpj: string;
  status: StatusConta;
  criado_em: string;
  extras: [string, string][];
  cliente?: Cliente;
}

const resumoDoCliente = (c: Cliente): Resumo => ({
  ...c,
  extras: [["Endereço", c.endereco ? enderecoEmLinha(c.endereco) : "Não informado"]],
  cliente: c,
});

const PAINEL: Partial<Record<string, { para: string; rotulo: string }>> = {
  LOJA: { para: "/minha-loja", rotulo: "Gerenciar minha loja" },
  ENTREGADOR: { para: "/entregador", rotulo: "Abrir painel de entregas" },
  ADMIN: { para: "/admin", rotulo: "Abrir administração" },
};

export function Conta() {
  const { sessao, sair } = useSessao();
  const navegar = useNavigate();
  const [erroSessao, setErroSessao] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const contaId = sessao?.contaId ?? "";
  const papel = sessao?.papel;

  // Cada papel lê o próprio perfil por uma rota diferente do Perfis, sempre com o access token.
  const { dados: resumo, erro, setDados } = useCarga<Resumo | null>(
    `${papel}:${contaId}`,
    async () =>
      papel === "CLIENTE"
        ? obterCliente(contaId).then(resumoDoCliente)
        : papel === "LOJA"
        ? obterPerfilLoja(contaId).then((l) => ({ ...l, extras: [["Razão social", l.razao_social]] }))
        : papel === "ENTREGADOR"
          ? obterEntregador(contaId).then((e) => ({ ...e, extras: [] }))
          : papel === "ADMIN"
            ? obterPerfil(contaId).then((p) => ({
                ...p,
                extras: p.data_nascimento ? [["Nascimento", data(p.data_nascimento)]] : [],
              }))
            : null,
    "Não foi possível carregar o seu perfil.",
  );

  if (!sessao) return null;

  async function atualizarPermissoes() {
    setAtualizando(true);
    setErroSessao("");
    try {
      await recarregarPermissoes();
    } catch (e) {
      setErroSessao(explicarErro(e, "Não foi possível atualizar as permissões."));
    } finally {
      setAtualizando(false);
    }
  }

  async function sairDaConta() {
    navegar("/");
    await sair();
  }

  const painel = PAINEL[sessao.papel];

  return (
    <>
      <h1>Minha conta</h1>
      <div className="duas-colunas">
        <section className="cartao">
          <h2>Perfil</h2>
          {erro ? (
            <p className="erro" role="alert">
              {erro}
            </p>
          ) : !resumo ? (
            <p className="mudo">Carregando perfil…</p>
          ) : (
            <dl className="dados">
              <div>
                <dt>Nome</dt>
                <dd>{resumo.nome}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{resumo.email}</dd>
              </div>
              <div>
                <dt>Telefone</dt>
                <dd>{resumo.telefone}</dd>
              </div>
              <div>
                <dt>CPF/CNPJ</dt>
                <dd>{documento(resumo.cpf_cnpj)}</dd>
              </div>
              {resumo.extras.map(([rotulo, valor]) => (
                <div key={rotulo}>
                  <dt>{rotulo}</dt>
                  <dd>{valor}</dd>
                </div>
              ))}
              <div>
                <dt>Situação</dt>
                <dd>
                  <Selo status={resumo.status} rotulo={STATUS_CONTA[resumo.status]} />
                </dd>
              </div>
              <div>
                <dt>Conta criada em</dt>
                <dd>{dataHora(resumo.criado_em)}</dd>
              </div>
            </dl>
          )}
          {painel ? (
            <Link to={painel.para} className="botao">
              {painel.rotulo}
            </Link>
          ) : (
            <a href={CATALOGO_URL_ENTRADA_SSO} className="botao">
              Ver lojas
            </a>
          )}
        </section>

        <aside className="cartao resumo" aria-label="Sessão e permissões">
          <h2>Sessão</h2>
          <dl className="dados">
            <div>
              <dt>Papel</dt>
              <dd>{PAPEIS[sessao.papel]}</dd>
            </div>
            <div>
              <dt>ID da conta</dt>
              <dd className="mono">{sessao.contaId}</dd>
            </div>
            <div>
              <dt>Token renova às</dt>
              <dd>{new Date(sessao.expiraEm - 60_000).toLocaleTimeString("pt-BR", { timeStyle: "short" })}</dd>
            </div>
          </dl>
          <h3>Permissões do papel</h3>
          {sessao.permissoes.length ? (
            <ul className="etiquetas">
              {sessao.permissoes.map((p) => (
                <li key={p} className="etiqueta mono">
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mudo">Nenhuma permissão associada a este papel.</p>
          )}
          {erroSessao ? (
            <p className="erro" role="alert">
              {erroSessao}
            </p>
          ) : null}
          <p className="mudo pequeno">As permissões vêm do serviço de Autorização (RBAC) e valem na hora em que mudam.</p>
          <div className="acoes">
            <button type="button" className="botao botao--contorno" onClick={atualizarPermissoes} disabled={atualizando}>
              {atualizando ? "Atualizando…" : "Atualizar permissões"}
            </button>
            <button type="button" className="botao" onClick={sairDaConta}>
              Sair
            </button>
          </div>
        </aside>
      </div>

      {resumo?.cliente ? (
        <>
          <FormCliente cliente={resumo.cliente} aoSalvar={(c) => setDados(resumoDoCliente(c))} />
          <ApagarConta
            descricao="Apaga o seu cadastro, o seu login e encerra todas as sessões. Não dá para desfazer."
            aoApagar={async () => {
              await apagarCliente(contaId);
              navegar("/");
              await sair();
            }}
          />
        </>
      ) : null}
    </>
  );
}

// PATCH /clientes/{id}: nome, telefone e endereço. E-mail e CPF não mudam por aqui.
function FormCliente({ cliente, aoSalvar }: { cliente: Cliente; aoSalvar: (c: Cliente) => void }) {
  const [nome, setNome] = useState(cliente.nome);
  const [telefone, setTelefone] = useState(cliente.telefone);
  const [comEndereco, setComEndereco] = useState(cliente.endereco !== null);
  const [endereco, setEndereco] = useState(() => (cliente.endereco ? deEndereco(cliente.endereco) : enderecoVazio));
  const [estado, setEstado] = useState({ enviando: false, erro: "", ok: "" });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setEstado({ enviando: true, erro: "", ok: "" });
    try {
      aoSalvar(
        await editarCliente(cliente.id, {
          nome: nome.trim(),
          telefone: telefone.trim(),
          endereco: comEndereco ? paraEndereco(endereco) : null,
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
      <p className="mudo pequeno">
        E-mail {cliente.email} · CPF {documento(cliente.cpf_cnpj)}. Esses dois não mudam por aqui.
      </p>
      <div className="par">
        <div>
          <Campo id="cli-nome" rotulo="Nome" required minLength={2} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div>
          <Campo id="cli-telefone" rotulo="Telefone" type="tel" required minLength={8} maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </div>
      </div>
      <label className="alternar">
        <input type="checkbox" checked={comEndereco} onChange={(e) => setComEndereco(e.target.checked)} />
        Tenho um endereço de entrega
      </label>
      {comEndereco ? (
        <CamposEndereco valor={endereco} onChange={setEndereco} />
      ) : cliente.endereco ? (
        <p className="mudo pequeno">Ao salvar, o endereço atual será removido.</p>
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
        {estado.enviando ? "Salvando…" : "Salvar dados"}
      </button>
    </form>
  );
}
