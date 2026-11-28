import { Link, useParams } from "react-router-dom";
import { listarHorarios, obterLoja } from "../api";
import type { Horario } from "../api/types";
import { LogoLoja } from "../components/CartaoLoja";
import { Selo } from "../components/Selo";
import { categoria, cep, DIAS, FUNCIONAMENTO, hora, ORDEM_DIAS, reais, tempoEstimado } from "../formato";
import { useCarga } from "../hooks";
import { useSessao } from "../store";

export function Horarios({ horarios }: { horarios: Horario[] }) {
  if (horarios.length === 0) return <p className="mudo">A loja ainda não informou os horários.</p>;
  return (
    <dl className="dados dados--horarios">
      {ORDEM_DIAS.map((dia) => {
        const doDia = horarios.filter((h) => h.dia_semana === dia);
        return (
          <div key={dia}>
            <dt>{DIAS[dia]}</dt>
            <dd>{doDia.length ? doDia.map((h) => `${hora(h.abre)}–${hora(h.fecha)}`).join(", ") : "Fechado"}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export function LojaPage() {
  const { id = "" } = useParams();
  const { sessao } = useSessao();
  const { dados, erro } = useCarga(
    `loja:${id}`,
    () => Promise.all([obterLoja(id), listarHorarios(id)]),
    "Não foi possível carregar a loja.",
  );
  const [loja, horarios] = dados ?? [null, []];

  if (erro) {
    return (
      <section className="cartao cartao--estreito">
        <h1>Loja indisponível</h1>
        <p className="erro" role="alert">
          {erro}
        </p>
        <Link to="/" className="botao">
          Ver outras lojas
        </Link>
      </section>
    );
  }
  if (!loja) return <p className="vazio">Carregando loja…</p>;

  const c = categoria(loja.categoria);
  const tempo = tempoEstimado(loja.tempo_estimado_min, loja.tempo_estimado_max);
  const e = loja.endereco;

  return (
    <>
      <section className="loja" style={{ background: c.cor }}>
        <LogoLoja l={loja} grande />
        <div>
          <h1>{loja.nome}</h1>
          <p>
            {c.nome}
            {tempo ? ` · ${tempo}` : ""} · {e.bairro}, {e.cidade}
          </p>
          <p className="loja__selos">
            <Selo status={loja.status_funcionamento} rotulo={FUNCIONAMENTO[loja.status_funcionamento]} />
            {loja.taxa_entrega === 0 ? <span className="selo selo--ok">Entrega grátis</span> : null}
          </p>
        </div>
      </section>

      {sessao?.papel === "LOJA" && sessao.contaId === loja.id ? (
        <p className="aviso">
          Esta é a sua loja. <Link to="/minha-loja">Editar informações e horários</Link>
        </p>
      ) : null}

      <div className="duas-colunas">
        <div className="coluna">
          <section className="cartao">
            <h2>Sobre</h2>
            <p>{loja.descricao || <span className="mudo">A loja ainda não escreveu uma descrição.</span>}</p>
            <dl className="dados">
              <div>
                <dt>Entrega</dt>
                <dd>{loja.taxa_entrega === 0 ? "Grátis" : reais(loja.taxa_entrega)}</dd>
              </div>
              {tempo ? (
                <div>
                  <dt>Tempo estimado</dt>
                  <dd>{tempo}</dd>
                </div>
              ) : null}
              <div>
                <dt>Razão social</dt>
                <dd>{loja.razao_social}</dd>
              </div>
            </dl>
          </section>
          <section className="cartao">
            <h2>Endereço</h2>
            <p>
              {e.logradouro}, {e.numero}
              {e.complemento ? ` – ${e.complemento}` : ""}
              <br />
              {e.bairro} · {e.cidade}/{e.uf} · CEP {cep(e.cep)}
            </p>
            {e.referencia ? <p className="mudo">Referência: {e.referencia}</p> : null}
          </section>
        </div>
        <aside className="cartao resumo" aria-label="Horários de funcionamento">
          <h2>Horários</h2>
          <Horarios horarios={horarios} />
        </aside>
      </div>
    </>
  );
}
