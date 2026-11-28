import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { PAPEIS } from "../formato";
import { useSessao } from "../store";

export function Layout() {
  const { sessao, pode, sair } = useSessao();
  const navegar = useNavigate();

  async function sairDaConta() {
    navegar("/");
    await sair();
  }

  // Cada papel tem o seu painel; o ADMIN chega à administração pela permissão do RBAC.
  const painel =
    sessao?.papel === "LOJA"
      ? { para: "/minha-loja", rotulo: "Minha loja", icone: "🏪" }
      : sessao?.papel === "ENTREGADOR"
        ? { para: "/entregador", rotulo: "Entregas", icone: "🛵" }
        : pode("perfis:listar")
          ? { para: "/admin", rotulo: "Admin", icone: "🛡️" }
          : null;

  return (
    <div className="app">
      <header className="topo">
        <div className="topo__interno">
          <Link to="/" className="marca" aria-label="Zeppel, página inicial">
            zeppel
          </Link>
          <span className="endereco">
            {sessao ? (
              <>
                Conectado como <b>{PAPEIS[sessao.papel]}</b>
              </>
            ) : (
              "Lojas, entregadores e clientes de Garanhuns"
            )}
          </span>
          <nav className="topo__nav" aria-label="Principal">
            <NavLink to="/" end>
              Lojas
            </NavLink>
            {painel ? <NavLink to={painel.para}>{painel.rotulo}</NavLink> : null}
            {pode("rbac:gerenciar") ? <NavLink to="/permissoes">Permissões</NavLink> : null}
            {sessao ? (
              <>
                <NavLink to="/conta">Minha conta</NavLink>
                <button type="button" className="link pilula" onClick={sairDaConta}>
                  Sair
                </button>
              </>
            ) : (
              <>
                <NavLink to="/cadastro">Criar conta</NavLink>
                <NavLink to="/entrar" className="pilula">
                  Entrar
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="conteudo">
        <Outlet />
      </main>

      <nav className="abas" aria-label="Navegação">
        <NavLink to="/" end>
          <span aria-hidden>🏠</span>Lojas
        </NavLink>
        {painel ? (
          <NavLink to={painel.para}>
            <span aria-hidden>{painel.icone}</span>
            {painel.rotulo}
          </NavLink>
        ) : sessao ? null : (
          <NavLink to="/cadastro">
            <span aria-hidden>📝</span>Criar conta
          </NavLink>
        )}
        {pode("rbac:gerenciar") ? (
          <NavLink to="/permissoes">
            <span aria-hidden>🔑</span>Permissões
          </NavLink>
        ) : null}
        <NavLink to={sessao ? "/conta" : "/entrar"}>
          <span aria-hidden>👤</span>
          {sessao ? "Conta" : "Entrar"}
        </NavLink>
      </nav>
    </div>
  );
}
