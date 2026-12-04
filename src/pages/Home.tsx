import { Link } from "react-router-dom";
import { CATALOGO_URL_ENTRADA_SSO, CATALOGO_URL_PUBLICA } from "../catalogo";
import { useSessao } from "../store";

export function Home() {
  const { sessao } = useSessao();
  const destinoCatalogo = sessao ? CATALOGO_URL_ENTRADA_SSO : CATALOGO_URL_PUBLICA;

  return (
    <>
      <section className="catalogo-cta" aria-labelledby="catalogo-titulo">
        <h1 id="catalogo-titulo">Fome de quê hoje?</h1>
        <p>Encontre restaurantes e pratos no Catálogo.</p>
        <a className="botao" href={destinoCatalogo}>
          Ver restaurantes
        </a>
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
