import { useState } from "react";
import { Link } from "react-router-dom";
import type { LojaPublica } from "../api/types";
import { categoria, FUNCIONAMENTO, reais, tempoEstimado } from "../formato";

export function LogoLoja({ l, grande = false }: { l: LojaPublica; grande?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  const c = categoria(l.categoria);
  return (
    <span className={`restaurante__logo${grande ? " restaurante__logo--grande" : ""}`} style={{ background: c.cor }} aria-hidden>
      {l.url_imagem && !falhou ? <img src={l.url_imagem} alt="" loading="lazy" onError={() => setFalhou(true)} /> : c.icone}
    </span>
  );
}

export function CartaoLoja({ l }: { l: LojaPublica }) {
  const aberta = l.status_funcionamento === "ABERTO";
  const tempo = tempoEstimado(l.tempo_estimado_min, l.tempo_estimado_max);
  return (
    <Link to={`/loja/${l.id}`} className={`restaurante${aberta ? "" : " restaurante--fechado"}`}>
      <LogoLoja l={l} />
      <span className="restaurante__info">
        <span className="restaurante__nome">{l.nome}</span>
        <span className="restaurante__meta">
          {categoria(l.categoria).nome}
          {tempo ? ` · ${tempo}` : ""} · {l.endereco.bairro}
        </span>
        <span className={aberta && l.taxa_entrega === 0 ? "frete frete--gratis" : "frete"}>
          {aberta
            ? l.taxa_entrega === 0
              ? "Entrega grátis"
              : `Entrega ${reais(l.taxa_entrega)}`
            : `${FUNCIONAMENTO[l.status_funcionamento]} agora`}
        </span>
      </span>
    </Link>
  );
}
