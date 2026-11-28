import type {
  CategoriaLoja,
  DiaSemana,
  Endereco,
  NovoEndereco,
  Papel,
  StatusConta,
  StatusEntregador,
  StatusFuncionamento,
  TipoVeiculo,
} from "./api/types";

export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "5,90", "5.90" ou "R$ 1.234,50" -> centavos. Vazio ou inválido -> null. */
export function paraCentavos(texto: string): number | null {
  const limpo = texto.replace(/[R$\s]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const deCentavos = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** "1990-01-31" -> "31/01/1990", sem passar por fuso horário. */
export const data = (iso: string) => iso.split("-").reverse().join("/");

export function documento(valor: string): string {
  if (/^\d{11}$/.test(valor)) return valor.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (/^[0-9A-Z]{14}$/.test(valor)) return valor.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, "$1.$2.$3/$4-$5");
  return valor;
}

/** CPF, CNPJ, placa e CNH como o Perfis guarda: sem pontos, traços, barras e espaços, em maiúsculas. */
export const semPontuacao = (valor: string) => valor.replace(/[.\-/\s]/g, "").toUpperCase();

export const cep = (valor: string) => valor.replace(/^(\d{5})(\d{3})$/, "$1-$2");

export const hora = (valor: string) => valor.slice(0, 5);

export const PAPEIS: Record<Papel, string> = {
  CLIENTE: "Cliente",
  LOJA: "Loja",
  ENTREGADOR: "Entregador",
  ADMIN: "Administrador",
};

export const STATUS_CONTA: Record<StatusConta, string> = {
  PENDENTE_APROVACAO: "Em análise",
  ATIVO: "Ativa",
  SUSPENSO: "Suspensa",
};

export const FUNCIONAMENTO: Record<StatusFuncionamento, string> = {
  ABERTO: "Aberta",
  FECHADO: "Fechada",
  INDISPONIVEL: "Indisponível",
};

export const STATUS_ENTREGADOR: Record<StatusEntregador, string> = {
  DISPONIVEL: "Disponível",
  OCUPADO: "Em entrega",
  INATIVO: "Offline",
};

export const VEICULOS: Record<TipoVeiculo, string> = {
  BICICLETA: "Bicicleta",
  MOTO: "Moto",
  CARRO: "Carro",
};

export const DIAS: Record<DiaSemana, string> = {
  SEGUNDA: "Segunda",
  TERCA: "Terça",
  QUARTA: "Quarta",
  QUINTA: "Quinta",
  SEXTA: "Sexta",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
};

export const ORDEM_DIAS = Object.keys(DIAS) as DiaSemana[];

export interface InfoCategoria {
  id: CategoriaLoja;
  nome: string;
  icone: string;
  cor: string;
}

export const CATEGORIAS: InfoCategoria[] = [
  { id: "PIZZARIA", nome: "Pizza", icone: "🍕", cor: "#ffe3d6" },
  { id: "HAMBURGUERIA", nome: "Hambúrguer", icone: "🍔", cor: "#fdebd0" },
  { id: "LANCHONETE", nome: "Lanches", icone: "🥪", cor: "#fff1c9" },
  { id: "JAPONESA", nome: "Japonesa", icone: "🍣", cor: "#ffe0e3" },
  { id: "BRASILEIRA", nome: "Brasileira", icone: "🍛", cor: "#f3e6d4" },
  { id: "ITALIANA", nome: "Italiana", icone: "🍝", cor: "#e3f1dc" },
  { id: "ARABE", nome: "Árabe", icone: "🥙", cor: "#f6ead6" },
  { id: "CHINESA", nome: "Chinesa", icone: "🥡", cor: "#fde0d6" },
  { id: "SAUDAVEL", nome: "Saudável", icone: "🥗", cor: "#dff3e2" },
  { id: "DOCERIA", nome: "Doces", icone: "🍰", cor: "#fbe3ef" },
  { id: "ACAITERIA", nome: "Açaí", icone: "🍇", cor: "#ece3f7" },
  { id: "PADARIA", nome: "Padaria", icone: "🥖", cor: "#f5ead9" },
  { id: "BEBIDAS", nome: "Bebidas", icone: "🥤", cor: "#dcecf7" },
  { id: "OUTROS", nome: "Outros", icone: "🍽️", cor: "#ecebea" },
];

export const categoria = (c: CategoriaLoja | null): InfoCategoria =>
  CATEGORIAS.find((x) => x.id === c) ?? CATEGORIAS[CATEGORIAS.length - 1];

export type Tom = "ok" | "aviso" | "erro" | "neutro";

const TONS: Record<string, Tom> = {
  ATIVO: "ok",
  ABERTO: "ok",
  DISPONIVEL: "ok",
  PENDENTE_APROVACAO: "aviso",
  OCUPADO: "aviso",
  SUSPENSO: "erro",
};

export const tomDe = (status: string): Tom => TONS[status] ?? "neutro";

export function tempoEstimado(min: number | null, max: number | null): string {
  if (min && max) return min === max ? `${min} min` : `${min}-${max} min`;
  if (max) return `até ${max} min`;
  if (min) return `${min} min`;
  return "";
}

// ---------- Formulário de endereço ----------
export interface EnderecoForm {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string;
}

export const enderecoVazio: EnderecoForm = {
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  referencia: "",
};

export const deEndereco = (e: Endereco): EnderecoForm => ({
  ...e,
  cep: cep(e.cep),
  complemento: e.complemento ?? "",
  referencia: e.referencia ?? "",
});

export const enderecoEmLinha = (e: Endereco) =>
  `${e.logradouro}, ${e.numero}${e.complemento ? ` – ${e.complemento}` : ""} · ${e.bairro} · ${e.cidade}/${e.uf}`;

export const paraEndereco = (e: EnderecoForm): NovoEndereco => ({
  cep: e.cep.replace(/\D/g, ""),
  logradouro: e.logradouro.trim(),
  numero: e.numero.trim(),
  complemento: e.complemento.trim() || null,
  bairro: e.bairro.trim(),
  cidade: e.cidade.trim(),
  uf: e.uf.trim().toUpperCase(),
  referencia: e.referencia.trim() || null,
});
