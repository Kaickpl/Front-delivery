import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { buscarLojas, explicarErro } from "../api";
import type { CategoriaLoja, LojaPublica } from "../api/types";
import { CartaoLoja } from "../components/CartaoLoja";
import { CATEGORIAS } from "../formato";
import { useSessao } from "../store";

export function Home() {
  const { sessao } = useSessao();
  const [lojas, setLojas] = useState<LojaPublica[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [cidade, setCidade] = useState("");
  const [categoria, setCategoria] = useState<CategoriaLoja | "">("");
  const [soAbertas, setSoAbertas] = useState(false);

  useEffect(() => {
    let ativo = true;
    const t = setTimeout(() => {
      // GET /lojas é público: só lojas com a conta ativa, abertas primeiro.
      buscarLojas({ nome: busca, cidade, categoria, status_funcionamento: soAbertas ? "ABERTO" : "" })
        .then((r) => {
          if (!ativo) return;
          setLojas(r);
          setErro("");
        })
        .catch((e) => ativo && setErro(explicarErro(e, "Não foi possível carregar as lojas.")));
    }, 250);
    return () => {
      ativo = false;
      clearTimeout(t);
    };
  }, [busca, cidade, categoria, soAbertas]);

  return (
    <>
      <section className="faixa">
        <div>
          <h1>Fome de quê hoje?</h1>
          <p>Encontre as lojas de Garanhuns e região cadastradas na plataforma.</p>
        </div>
        <div className="busca">
          <label className="busca__campo">
            <span className="sr">Buscar loja pelo nome</span>
            <input type="search" placeholder="Buscar loja pelo nome" maxLength={150} value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          <label className="busca__campo busca__campo--cidade">
            <span className="sr">Cidade</span>
            <input type="search" placeholder="Cidade" maxLength={100} value={cidade} onChange={(e) => setCidade(e.target.value)} />
          </label>
        </div>
      </section>

      <section aria-label="Categorias">
        <ul className="categorias">
          {CATEGORIAS.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`categoria${categoria === c.id ? " categoria--ativa" : ""}`}
                aria-pressed={categoria === c.id}
                onClick={() => setCategoria(categoria === c.id ? "" : c.id)}
              >
                <span className="categoria__icone" aria-hidden>
                  {c.icone}
                </span>
                {c.nome}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="titulo-secao">
          <h2>Lojas</h2>
          <label className="alternar">
            <input type="checkbox" checked={soAbertas} onChange={(e) => setSoAbertas(e.target.checked)} />
            Só abertas agora
          </label>
        </div>
        {erro ? (
          <p className="erro" role="alert">
            {erro}
          </p>
        ) : lojas === null ? (
          <p className="vazio">Carregando lojas…</p>
        ) : lojas.length === 0 ? (
          <p className="vazio">Nenhuma loja encontrada. Tente outra busca ou categoria.</p>
        ) : (
          <div className="grade">
            {lojas.map((l) => (
              <CartaoLoja key={l.id} l={l} />
            ))}
          </div>
        )}
      </section>

      {sessao ? null : (
        <section className="convites" aria-label="Faça parte">
          <Link to="/cadastro?tipo=cliente" className="convite">
            <span aria-hidden>🙋</span>
            <b>Peça com a sua conta</b>
            <span className="mudo">Cadastre-se como cliente.</span>
          </Link>
          <Link to="/cadastro?tipo=loja" className="convite">
            <span aria-hidden>🏪</span>
            <b>Tem um restaurante?</b>
            <span className="mudo">Cadastre a sua loja.</span>
          </Link>
          <Link to="/cadastro?tipo=entregador" className="convite">
            <span aria-hidden>🛵</span>
            <b>Quer fazer entregas?</b>
            <span className="mudo">Seja entregador.</span>
          </Link>
        </section>
      )}
    </>
  );
}
