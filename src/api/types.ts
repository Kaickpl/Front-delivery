// Os tipos das respostas seguem os schemas do Swagger de cada serviço (snake_case),
// para que o contrato fique igual ao do backend.

export type Papel = "CLIENTE" | "LOJA" | "ENTREGADOR" | "ADMIN";
export type StatusConta = "PENDENTE_APROVACAO" | "ATIVO" | "SUSPENSO";
export type StatusFuncionamento = "ABERTO" | "FECHADO" | "INDISPONIVEL";
export type TipoVeiculo = "BICICLETA" | "MOTO" | "CARRO";
export type StatusEntregador = "DISPONIVEL" | "OCUPADO" | "INATIVO";
export type DiaSemana = "SEGUNDA" | "TERCA" | "QUARTA" | "QUINTA" | "SEXTA" | "SABADO" | "DOMINGO";
export type CategoriaLoja =
  | "PIZZARIA"
  | "HAMBURGUERIA"
  | "LANCHONETE"
  | "JAPONESA"
  | "BRASILEIRA"
  | "ITALIANA"
  | "ARABE"
  | "CHINESA"
  | "SAUDAVEL"
  | "DOCERIA"
  | "ACAITERIA"
  | "PADARIA"
  | "BEBIDAS"
  | "OUTROS";

// ---------- Sessão (só no front) ----------
export interface Sessao {
  accessToken: string;
  refreshToken: string;
  expiraEm: number; // epoch em ms
  contaId: string;
  papel: Papel;
  permissoes: string[];
  jti: string;
}

// ---------- Auth ----------
export interface RespostaToken {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// ---------- Autorização/RBAC ----------
export interface TokenValidado {
  ativo: boolean;
  conta_id: string;
  role: Papel;
  jti: string;
  permissoes: string[];
}

export interface PermissaoCatalogo {
  codigo: string;
  descricao: string;
}

export interface PapelPermissoes {
  papel: Papel;
  permissoes: string[];
}

export interface PapelConta {
  conta_id: string;
  role: Papel;
}

export interface RegistroAuditoria {
  id: number;
  ocorrido_em: string;
  ator: string;
  acao: "PERMISSAO_CONCEDIDA" | "PERMISSAO_REMOVIDA" | "PAPEL_ASSOCIADO" | "PAPEL_REMOVIDO";
  papel: Papel | null;
  permissao: string | null;
  conta_id: string | null;
}

// ---------- Perfis ----------
export interface Endereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string | null;
}

export interface CepEncontrado {
  cep: string;
  logradouro: string | null;
  bairro: string | null;
  cidade: string;
  uf: string;
}

interface PerfilBase {
  id: string;
  nome: string;
  status: StatusConta;
  criado_em: string;
  atualizado_em: string;
}

export interface Cliente extends PerfilBase {
  cpf_cnpj: string;
  email: string;
  telefone: string;
  endereco: Endereco | null;
}

export interface LojaPublica extends PerfilBase {
  razao_social: string;
  descricao: string | null;
  url_imagem: string | null;
  categoria: CategoriaLoja | null; // opcional: o Catálogo define a categoria do restaurante
  taxa_entrega: number; // centavos
  tempo_estimado_min: number | null;
  tempo_estimado_max: number | null;
  status_funcionamento: StatusFuncionamento;
  endereco: Endereco;
}

export interface Loja extends LojaPublica {
  cpf_cnpj: string;
  email: string;
  telefone: string;
}

export interface Horario {
  dia_semana: DiaSemana;
  abre: string; // "18:00" ou "18:00:00"
  fecha: string;
}

export interface Entregador extends PerfilBase {
  cpf_cnpj: string;
  email: string;
  telefone: string;
  tipo_veiculo: TipoVeiculo;
  placa: string | null;
  cnh: string | null;
  status_entregador: StatusEntregador;
}

export interface PerfilAdmin extends PerfilBase {
  tipo: Papel;
  cpf_cnpj: string;
  email: string;
  telefone: string;
  data_nascimento: string | null;
  idade: number | null;
}

// ---------- Corpos de requisição ----------
export interface NovoCliente {
  nome: string;
  data_nascimento: string;
  cpf: string;
  email: string;
  senha: string;
  telefone: string;
  endereco: NovoEndereco | null;
}

export interface NovoEndereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string | null;
}

export interface NovaLoja {
  nome: string;
  cpf_cnpj: string;
  email: string;
  senha: string;
  telefone: string;
  razao_social: string;
  descricao: string | null;
  url_imagem: string | null;
  categoria: CategoriaLoja | null;
  taxa_entrega: number;
  tempo_estimado_min: number | null;
  tempo_estimado_max: number | null;
  endereco: NovoEndereco;
}

export interface NovoEntregador {
  nome: string;
  data_nascimento: string;
  cpf_cnpj: string;
  email: string;
  senha: string;
  telefone: string;
  tipo_veiculo: TipoVeiculo;
  placa: string | null;
  cnh: string | null;
}

export interface NovoAdmin {
  nome: string;
  cpf_cnpj: string;
  email: string;
  senha: string;
  telefone: string;
  data_nascimento: string;
}

export interface EdicaoContaLoja {
  nome: string;
  email: string;
  telefone: string;
  razao_social: string;
}

export interface EdicaoInformacoesLoja {
  descricao: string | null;
  url_imagem: string | null;
  categoria: CategoriaLoja;
  taxa_entrega: number;
  tempo_estimado_min: number | null;
  tempo_estimado_max: number | null;
  endereco: NovoEndereco;
}

/** E-mail, CPF e status não mudam por aqui; `endereco: null` remove o endereço. */
export interface EdicaoCliente {
  nome: string;
  telefone: string;
  endereco: NovoEndereco | null;
}

export interface EdicaoEntregador {
  nome: string;
  email: string;
  telefone: string;
  tipo_veiculo: TipoVeiculo;
  placa: string | null;
  cnh: string | null;
}

export interface EdicaoPerfilAdmin {
  nome?: string;
  email?: string;
  telefone?: string;
  data_nascimento?: string;
}
