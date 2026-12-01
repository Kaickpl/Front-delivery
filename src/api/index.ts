// Camada de API: uma função por operação, chamando os três serviços da Identidade.
// Em desenvolvimento o Vite repassa /api/auth, /api/perfis e /api/autorizacao para cada
// serviço (veja vite.config.ts). VITE_AUTH_URL, VITE_PERFIS_URL e VITE_AUTORIZACAO_URL
// trocam esses endereços quando o front é servido de outro lugar.
import type {
  CategoriaLoja,
  CepEncontrado,
  Cliente,
  EdicaoCliente,
  EdicaoContaLoja,
  EdicaoEntregador,
  EdicaoInformacoesLoja,
  EdicaoPerfilAdmin,
  Entregador,
  Horario,
  Loja,
  LojaPublica,
  NovaLoja,
  NovoAdmin,
  NovoCliente,
  NovoEntregador,
  Papel,
  PapelConta,
  PapelPermissoes,
  PerfilAdmin,
  PermissaoCatalogo,
  RegistroAuditoria,
  RespostaToken,
  Sessao,
  StatusConta,
  StatusEntregador,
  StatusFuncionamento,
  TokenValidado,
} from "./types";

type Servico = "AUTH" | "PERFIS" | "AUTORIZACAO";

const env = import.meta.env as Record<string, string | undefined>;
const urlDe = (s: Servico) => (env[`VITE_${s}_URL`] || `/api/${s.toLowerCase()}`).replace(/\/$/, "");

// Precisam ser iguais a OAUTH_CLIENT_ID e OAUTH_REDIRECT_URI do Auth.
export const CLIENT_ID = env.VITE_OAUTH_CLIENT_ID || "delivery-app";
export const REDIRECT_URI = env.VITE_OAUTH_REDIRECT_URI || "http://localhost:3000/oauth/callback";

const CHAVE_SESSAO = "identidade.sessao";
// Renova o access token (25 min) um pouco antes de vencer.
const MARGEM_MS = 60_000;

export class ErroApi extends Error {
  status: number;
  constructor(mensagem: string, status = 0) {
    super(mensagem);
    this.status = status;
  }
}

export const explicarErro = (e: unknown, padrao: string) => (e instanceof ErroApi ? e.message : padrao);

// ---------- Armazenamento ----------
function ler<T>(area: "local" | "sessao", chave: string): T | null {
  try {
    const v = (area === "local" ? localStorage : sessionStorage).getItem(chave);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function gravar(area: "local" | "sessao", chave: string, valor: unknown) {
  try {
    const s = area === "local" ? localStorage : sessionStorage;
    if (valor === null) s.removeItem(chave);
    else s.setItem(chave, JSON.stringify(valor));
  } catch {
    /* sem armazenamento: vale só até recarregar */
  }
}

// ---------- Mensagens de erro ----------
// Perfis e RBAC respondem {"erro": true, "mensagem": "..."}; o Auth usa {"detail": "..."}
// e, na validação, {"detail": [{"loc": [...], "msg": "..."}]}.
const CAMPOS: Record<string, string> = {
  nome: "Nome",
  cpf: "CPF",
  cpf_cnpj: "CPF/CNPJ",
  email: "E-mail",
  senha: "Senha",
  telefone: "Telefone",
  razao_social: "Razão social",
  descricao: "Descrição",
  url_imagem: "URL da imagem",
  categoria: "Categoria",
  taxa_entrega: "Taxa de entrega",
  valor_minimo_pedido: "Pedido mínimo",
  tempo_estimado_min: "Tempo mínimo",
  tempo_estimado_max: "Tempo máximo",
  cep: "CEP",
  logradouro: "Logradouro",
  numero: "Número",
  complemento: "Complemento",
  bairro: "Bairro",
  cidade: "Cidade",
  uf: "UF",
  referencia: "Referência",
  tipo_veiculo: "Veículo",
  placa: "Placa",
  cnh: "CNH",
  data_nascimento: "Data de nascimento",
  abre: "Abre",
  fecha: "Fecha",
  dia_semana: "Dia",
  horarios: "Horários",
};

const TRADUCOES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^String should have at least (\d+) characters?/, (m) => `deve ter pelo menos ${m[1]} caracteres`],
  [/^String should have at most (\d+) characters?/, (m) => `deve ter no máximo ${m[1]} caracteres`],
  [/^value is not a valid email address/, () => "e-mail inválido"],
  [/^Field required/, () => "obrigatório"],
  [/^Input should be greater than or equal to 0/, () => "não pode ser negativo"],
  [/^Input should be greater than (\d+)/, (m) => `deve ser maior que ${m[1]}`],
  [/^Input should be a valid integer/, () => "deve ser um número inteiro"],
  [/^Input should be a valid date/, () => "data inválida"],
  [/^Input should be a valid time/, () => "horário inválido"],
  [/^Input should be /, () => "opção inválida"],
];

function traduzir(msg: string): string {
  for (const [padrao, texto] of TRADUCOES) {
    const m = msg.match(padrao);
    if (m) return texto(m);
  }
  return msg;
}

function explicarValidacao(texto: string): string {
  return texto
    .split("; ")
    .map((parte) => {
      const i = parte.indexOf(": ");
      const campo = i > 0 ? parte.slice(0, i) : "";
      if (!/^[a-z_][a-z_.0-9]*$/.test(campo)) return traduzir(parte);
      const ultimo = campo.replace(/\.\d+/g, "").split(".").pop() ?? campo;
      return `${CAMPOS[ultimo] ?? campo}: ${traduzir(parte.slice(i + 2))}`;
    })
    .join(" · ");
}

function mensagemDeErro(dados: unknown, status: number): string {
  const d = (dados && typeof dados === "object" ? dados : {}) as Record<string, unknown>;
  let texto = "";
  if (typeof d.mensagem === "string") texto = d.mensagem;
  else if (typeof d.detail === "string") texto = d.detail;
  else if (Array.isArray(d.detail)) {
    texto = d.detail
      .map((e: { loc?: unknown[]; msg?: string }) => {
        const campo = (e.loc ?? []).slice(1).join(".");
        const msg = (e.msg ?? "").replace(/^Value error, /, "");
        return campo ? `${campo}: ${msg}` : msg;
      })
      .join("; ");
  }
  if (texto) return status === 422 ? explicarValidacao(texto) : texto;
  if (status === 401) return "Sua sessão expirou. Entre de novo.";
  if (status === 403) return "Você não tem permissão para fazer isso.";
  if (status === 404) return "Não encontrado.";
  if (status >= 500) return "Serviço indisponível no momento. Tente de novo em instantes.";
  return "Algo deu errado.";
}

// ---------- HTTP ----------
interface Opcoes {
  metodo?: string;
  corpo?: unknown;
  form?: Record<string, string>; // application/x-www-form-urlencoded (rotas OAuth)
  token?: string; // token explícito, sem renovação
  autenticado?: boolean; // usa o token da sessão e renova quando preciso
  chave?: string; // Idempotency-Key
}

async function enviar(servico: Servico, caminho: string, opcoes: Opcoes, token?: string): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (opcoes.form) body = new URLSearchParams(opcoes.form);
  else if (opcoes.corpo !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opcoes.corpo);
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opcoes.chave) headers["Idempotency-Key"] = opcoes.chave;
  try {
    return await fetch(`${urlDe(servico)}${caminho}`, { method: opcoes.metodo ?? "GET", headers, body });
  } catch {
    throw new ErroApi("Serviço indisponível. Tente de novo em instantes.", 503);
  }
}

async function http<T>(servico: Servico, caminho: string, opcoes: Opcoes = {}): Promise<T> {
  let resp: Response;
  if (opcoes.autenticado) {
    const token = await tokenAtual();
    resp = await enviar(servico, caminho, opcoes, token);
    if (resp.status === 401) {
      // O token pode ter expirado no caminho ou o papel mudou: renova uma vez e repete.
      resp = await enviar(servico, caminho, opcoes, await renovarSessao(token));
      if (resp.status === 401) definirSessao(null);
    }
  } else {
    resp = await enviar(servico, caminho, opcoes, opcoes.token);
  }
  if (resp.status === 204) return undefined as T;
  const dados: unknown = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new ErroApi(mensagemDeErro(dados, resp.status), resp.status);
  return dados as T;
}

function consulta(params: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

const id = encodeURIComponent;

// ---------- Sessão (tokens do Auth + permissões do RBAC) ----------
let sessaoAtual: Sessao | null = ler<Sessao>("local", CHAVE_SESSAO);
const ouvintes = new Set<(s: Sessao | null) => void>();

export const sessaoSalva = () => sessaoAtual;

export function observarSessao(fn: (s: Sessao | null) => void): () => void {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

function definirSessao(s: Sessao | null, persistir = true) {
  sessaoAtual = s;
  if (persistir) gravar("local", CHAVE_SESSAO, s);
  ouvintes.forEach((fn) => fn(s));
}

// Outra aba entrou, saiu ou renovou os tokens: usa o mesmo par para não reutilizar
// um refresh token já trocado (o Auth revoga a sessão inteira quando isso acontece).
window.addEventListener("storage", (e) => {
  if (e.key === CHAVE_SESSAO || e.key === null) definirSessao(ler<Sessao>("local", CHAVE_SESSAO), false);
});

async function tokenAtual(): Promise<string> {
  const s = sessaoAtual;
  if (!s) throw new ErroApi("Entre na sua conta para continuar.", 401);
  if (s.expiraEm - Date.now() > MARGEM_MS) return s.accessToken;
  return renovarSessao(s.accessToken);
}

async function montarSessao(t: RespostaToken, anterior?: Sessao): Promise<Sessao> {
  const tokens = {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiraEm: Date.now() + t.expires_in * 1000,
  };
  try {
    // O RBAC confirma o token e devolve o papel e as permissões atuais desse papel.
    const v = await http<TokenValidado>("AUTORIZACAO", "/v1/tokens/validar", { metodo: "POST", token: t.access_token });
    return { ...tokens, contaId: v.conta_id, papel: v.role, permissoes: v.permissoes, jti: v.jti };
  } catch (e) {
    // Na renovação o refresh antigo já foi trocado: guarda o par novo com as permissões conhecidas.
    if (anterior) return { ...anterior, ...tokens };
    throw e;
  }
}

let renovacao: Promise<string> | null = null;

function renovarSessao(tokenRecusado: string): Promise<string> {
  // Uma renovação por vez nesta aba e, com Web Locks, entre as abas.
  renovacao ??= (
    navigator.locks
      ? navigator.locks.request("identidade.renovar", () => executarRenovacao(tokenRecusado))
      : executarRenovacao(tokenRecusado)
  ).finally(() => {
    renovacao = null;
  });
  return renovacao;
}

async function executarRenovacao(tokenRecusado: string): Promise<string> {
  const gravada = ler<Sessao>("local", CHAVE_SESSAO) ?? sessaoAtual;
  if (!gravada) {
    definirSessao(null);
    throw new ErroApi("Sua sessão terminou. Entre de novo.", 401);
  }
  // Outra aba pode ter renovado enquanto esperávamos a vez.
  if (gravada.accessToken !== tokenRecusado && gravada.expiraEm - Date.now() > MARGEM_MS) {
    definirSessao(gravada, false);
    return gravada.accessToken;
  }
  let tokens: RespostaToken;
  try {
    tokens = await http<RespostaToken>("AUTH", "/v1/oauth/tokens", {
      metodo: "POST",
      form: { grant_type: "refresh_token", refresh_token: gravada.refreshToken },
    });
  } catch (e) {
    if (e instanceof ErroApi && e.status >= 400 && e.status < 500) {
      definirSessao(null);
      throw new ErroApi(e.status === 403 ? "Sua conta não está ativa no momento." : "Sua sessão expirou. Entre de novo.", 401);
    }
    throw e;
  }
  const nova = await montarSessao(tokens, gravada);
  definirSessao(nova);
  return nova.accessToken;
}

export async function recarregarPermissoes(): Promise<void> {
  const v = await http<TokenValidado>("AUTORIZACAO", "/v1/tokens/validar", { metodo: "POST", autenticado: true });
  const s = sessaoAtual;
  if (s) definirSessao({ ...s, contaId: v.conta_id, papel: v.role, permissoes: v.permissoes, jti: v.jti });
}

// ---------- Auth: login com e-mail e senha (Authorization Code + PKCE) ----------
function base64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const caminhoSeguro = (v: string | null | undefined) => (v && v.startsWith("/") && !v.startsWith("//") ? v : "/");

// Mensagens do POST /v1/oauth/entrar, que responde {"detail": "..."}.
function erroDeLogin(dados: unknown, status: number): ErroApi {
  if (status === 401) {
    return new ErroApi(
      "E-mail ou senha incorretos. Depois de 5 tentativas erradas em 15 minutos, o login fica bloqueado por 15 minutos.",
      401,
    );
  }
  if (status === 403) {
    return new ErroApi(
      "Sua conta ainda não está ativa. Contas de cliente precisam da aprovação de um administrador.",
      403,
    );
  }
  if (status === 422) return new ErroApi("Informe um e-mail válido e a senha.", 422);
  if (status >= 500 && status !== 503) return new ErroApi("O serviço de login teve um erro interno. Tente de novo em instantes.", status);
  return new ErroApi(mensagemDeErro(dados, status), status);
}

/**
 * Login pela tela do front. O formulário vai para o Auth em POST /v1/oauth/entrar com um
 * desafio PKCE; o Auth confere a senha, o status em Perfis e o papel no RBAC e responde com
 * redirecionamento para REDIRECT_URI levando o código. O front lê o código no endereço final
 * e o troca, com o verificador PKCE, pelos tokens. O redirecionamento só pode ser lido na
 * mesma origem, por isso o login passa pelo proxy /api/auth.
 */
export async function entrar(email: string, senha: string): Promise<Sessao> {
  if (!window.crypto?.subtle) {
    throw new ErroApi("Abra o site por https ou por localhost para entrar com segurança.");
  }
  const verificador = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));

  let resp: Response;
  try {
    resp = await fetch(`${urlDe("AUTH")}/v1/oauth/entrar`, {
      method: "POST",
      body: new URLSearchParams({
        email: email.trim(),
        senha,
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: "code",
        code_challenge: base64url(new Uint8Array(resumo)),
        code_challenge_method: "S256",
        state,
      }),
    });
  } catch {
    throw new ErroApi("Serviço de login indisponível. Tente de novo em instantes.", 503);
  }

  const destino = new URL(resp.url, window.location.href);
  const code = resp.redirected ? destino.searchParams.get("code") : null;
  if (!code) {
    throw erroDeLogin(await resp.json().catch(() => ({})), resp.ok ? 502 : resp.status);
  }
  if (destino.searchParams.get("state") !== state) {
    throw new ErroApi("Não foi possível confirmar o login. Tente de novo.", 400);
  }

  const tokens = await http<RespostaToken>("AUTH", "/v1/oauth/tokens", {
    metodo: "POST",
    form: {
      grant_type: "authorization_code",
      code,
      code_verifier: verificador,
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
    },
  });
  let sessao: Sessao;
  try {
    sessao = await montarSessao(tokens);
  } catch (e) {
    await revogar(tokens.refresh_token);
    throw e;
  }
  definirSessao(sessao);
  return sessao;
}

// A transação PKCE fica na sessionStorage para sobreviver ao redirecionamento de página,
// sem compartilhar o verificador entre abas.
const CHAVE_OAUTH_PENDENTE = "identidade.oauth.pendente";
interface OAuthPendente {
  verificador: string;
  state: string;
  voltar: string;
}

/** Inicia Authorization Code + PKCE redirecionando para a tela hospedada pelo Auth. */
export async function iniciarLogin(voltar?: string): Promise<void> {
  if (!window.crypto?.subtle) {
    throw new ErroApi("Abra o site por https ou por localhost para entrar com segurança.");
  }
  const verificador = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const pendente: OAuthPendente = { verificador, state, voltar: caminhoSeguro(voltar) };
  try {
    sessionStorage.setItem(CHAVE_OAUTH_PENDENTE, JSON.stringify(pendente));
  } catch {
    throw new ErroApi("Não foi possível iniciar o login neste navegador.");
  }

  const parametros = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    code_challenge: base64url(new Uint8Array(resumo)),
    code_challenge_method: "S256",
    state,
  });
  window.location.assign(`${urlDe("AUTH")}/v1/oauth/autorizar?${parametros}`);
}

/**
 * Compartilha a conclusão entre os efeitos duplicados do React StrictMode. O código OAuth
 * é de uso único; duas chamadas simultâneas não podem tentar trocá-lo duas vezes.
 */
let conclusaoOAuth: Promise<{ sessao: Sessao; voltar: string }> | null = null;

export function concluirLogin(busca: string): Promise<{ sessao: Sessao; voltar: string }> {
  conclusaoOAuth ??= concluirLoginUmaVez(busca).finally(() => {
    conclusaoOAuth = null;
  });
  return conclusaoOAuth;
}

async function concluirLoginUmaVez(busca: string): Promise<{ sessao: Sessao; voltar: string }> {
  const parametros = new URLSearchParams(busca);
  let pendente: OAuthPendente | null = null;
  try {
    const salvo = sessionStorage.getItem(CHAVE_OAUTH_PENDENTE);
    if (salvo) pendente = JSON.parse(salvo) as OAuthPendente;
    sessionStorage.removeItem(CHAVE_OAUTH_PENDENTE);
  } catch {
    throw new ErroApi("Não foi possível recuperar os dados do login. Tente entrar novamente.", 400);
  }
  if (!pendente || parametros.get("state") !== pendente.state) {
    throw new ErroApi("Não foi possível confirmar o login. Tente entrar novamente.", 400);
  }
  const codigo = parametros.get("code");
  if (!codigo) throw new ErroApi("O Auth não devolveu um código de autorização.", 400);

  const tokens = await http<RespostaToken>("AUTH", "/v1/oauth/tokens", {
    metodo: "POST",
    form: {
      grant_type: "authorization_code",
      code: codigo,
      code_verifier: pendente.verificador,
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
    },
  });
  let sessao: Sessao;
  try {
    sessao = await montarSessao(tokens);
  } catch (e) {
    await revogar(tokens.refresh_token);
    throw e;
  }
  definirSessao(sessao);
  return { sessao, voltar: pendente.voltar };
}

async function revogar(refreshToken: string): Promise<boolean> {
  try {
    await http("AUTH", "/v1/oauth/revogar", {
      metodo: "POST",
      form: { token: refreshToken, token_type_hint: "refresh_token" },
    });
    return true;
  } catch {
    return false;
  }
}

// ---------- Auth: troca de senha (versão simplificada, sem e-mail) ----------
// Se o e-mail tiver conta, o Auth devolve um token de uso único para a troca.
export async function pedirTrocaSenha(email: string): Promise<{ token: string; expira_em_minutos: number }> {
  try {
    return await http("AUTH", "/v1/senha/esqueci", { metodo: "POST", corpo: { email: email.trim() } });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) {
      throw new ErroApi("Não encontramos uma conta com este e-mail.", 404);
    }
    throw e;
  }
}

export async function trocarSenha(token: string, senha: string): Promise<void> {
  try {
    await http<void>("AUTH", "/v1/senha/redefinir", { metodo: "POST", corpo: { token, senha } });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 400) {
      throw new ErroApi("O tempo para trocar a senha acabou. Comece de novo.", 400);
    }
    throw e;
  }
}

// Revoga a família inteira da sessão no Auth. Devolve false se o Auth não confirmou.
export async function sair(): Promise<boolean> {
  const s = sessaoAtual;
  definirSessao(null);
  return s ? revogar(s.refreshToken) : true;
}

// ---------- Perfis: cadastro (público, com Idempotency-Key) ----------
export const cadastrarCliente = (dados: NovoCliente, chave: string) =>
  http<Cliente>("PERFIS", "/clientes", { metodo: "POST", corpo: dados, chave });

export const cadastrarLoja = (dados: NovaLoja, chave: string) =>
  http<Loja>("PERFIS", "/lojas", { metodo: "POST", corpo: dados, chave });

export const cadastrarEntregador = (dados: NovoEntregador, chave: string) =>
  http<Entregador>("PERFIS", "/entregadores", { metodo: "POST", corpo: dados, chave });

export const consultarCep = (cep: string) =>
  http<CepEncontrado>("PERFIS", `/enderecos/cep/${id(cep.replace(/\D/g, ""))}`);

// ---------- Perfis: vitrine pública ----------
export interface FiltrosLojas {
  nome?: string;
  categoria?: CategoriaLoja | "";
  cidade?: string;
  status_funcionamento?: StatusFuncionamento | "";
  skip?: number;
  limit?: number;
}

export const buscarLojas = (f: FiltrosLojas = {}) =>
  http<LojaPublica[]>("PERFIS", `/lojas${consulta({ ...f, nome: f.nome?.trim(), cidade: f.cidade?.trim() })}`);

export const obterLoja = (lojaId: string) => http<LojaPublica>("PERFIS", `/lojas/${id(lojaId)}`);

export const listarHorarios = (lojaId: string) => http<Horario[]>("PERFIS", `/lojas/${id(lojaId)}/horarios`);

// ---------- Perfis: área da loja (perfil:ler_proprio, perfil:editar_proprio, loja:operar) ----------
export const obterPerfilLoja = (lojaId: string) =>
  http<Loja>("PERFIS", `/lojas/${id(lojaId)}/perfil`, { autenticado: true });

export const editarContaLoja = (lojaId: string, dados: Partial<EdicaoContaLoja>) =>
  http<Loja>("PERFIS", `/lojas/${id(lojaId)}`, { metodo: "PATCH", corpo: dados, autenticado: true });

export const editarInformacoesLoja = (lojaId: string, dados: Partial<EdicaoInformacoesLoja>) =>
  http<Loja>("PERFIS", `/lojas/${id(lojaId)}/informacoes`, { metodo: "PATCH", corpo: dados, autenticado: true });

export const definirHorarios = (lojaId: string, horarios: Horario[]) =>
  http<Horario[]>("PERFIS", `/lojas/${id(lojaId)}/horarios`, { metodo: "PUT", corpo: { horarios }, autenticado: true });

export const alterarFuncionamento = (lojaId: string, status: StatusFuncionamento) =>
  http<Loja>("PERFIS", `/lojas/${id(lojaId)}/status`, {
    metodo: "PATCH",
    corpo: { status_funcionamento: status },
    autenticado: true,
  });

export const apagarLoja = (lojaId: string) =>
  http<void>("PERFIS", `/lojas/${id(lojaId)}`, { metodo: "DELETE", autenticado: true });

// ---------- Perfis: cliente (perfil:ler_proprio, perfil:editar_proprio, perfil:remover_proprio) ----------
export const obterCliente = (clienteId: string) =>
  http<Cliente>("PERFIS", `/clientes/${id(clienteId)}`, { autenticado: true });

export const editarCliente = (clienteId: string, dados: Partial<EdicaoCliente>) =>
  http<Cliente>("PERFIS", `/clientes/${id(clienteId)}`, { metodo: "PATCH", corpo: dados, autenticado: true });

export const apagarCliente = (clienteId: string) =>
  http<void>("PERFIS", `/clientes/${id(clienteId)}`, { metodo: "DELETE", autenticado: true });

// ---------- Perfis: entregador ----------
export const obterEntregador = (entregadorId: string) =>
  http<Entregador>("PERFIS", `/entregadores/${id(entregadorId)}`, { autenticado: true });

export const editarEntregador = (entregadorId: string, dados: Partial<EdicaoEntregador>) =>
  http<Entregador>("PERFIS", `/entregadores/${id(entregadorId)}`, { metodo: "PATCH", corpo: dados, autenticado: true });

export const alterarStatusEntregador = (entregadorId: string, status: StatusEntregador) =>
  http<Entregador>("PERFIS", `/entregadores/${id(entregadorId)}/status`, {
    metodo: "PATCH",
    corpo: { status_entregador: status },
    autenticado: true,
  });

export const apagarEntregador = (entregadorId: string) =>
  http<void>("PERFIS", `/entregadores/${id(entregadorId)}`, { metodo: "DELETE", autenticado: true });

export const listarEntregadores = (status: StatusEntregador | "", skip = 0, limit = 50) =>
  http<Entregador[]>(
    "PERFIS",
    `/entregadores${status ? `/status/${id(status)}` : ""}${consulta({ skip, limit })}`,
    { autenticado: true },
  );

// ---------- Perfis: administração ----------
export interface FiltrosPerfis {
  tipo?: Papel | "";
  status?: StatusConta | "";
  skip?: number;
  limit?: number;
}

export const listarPerfis = (f: FiltrosPerfis = {}) =>
  http<PerfilAdmin[]>("PERFIS", `/admin/perfis${consulta({ ...f })}`, { autenticado: true });

export const obterPerfil = (perfilId: string) =>
  http<PerfilAdmin>("PERFIS", `/admin/perfis/${id(perfilId)}`, { autenticado: true });

export const editarPerfil = (perfilId: string, dados: EdicaoPerfilAdmin) =>
  http<PerfilAdmin>("PERFIS", `/admin/perfis/${id(perfilId)}`, { metodo: "PATCH", corpo: dados, autenticado: true });

export const alterarStatusPerfil = (perfilId: string, status: StatusConta) =>
  http<PerfilAdmin>("PERFIS", `/admin/perfis/${id(perfilId)}/status`, {
    metodo: "PATCH",
    corpo: { status },
    autenticado: true,
  });

export const removerPerfil = (perfilId: string) =>
  http<void>("PERFIS", `/admin/perfis/${id(perfilId)}`, { metodo: "DELETE", autenticado: true });

export const criarAdmin = (dados: NovoAdmin, chave: string) =>
  http<PerfilAdmin>("PERFIS", "/admin/admins", { metodo: "POST", corpo: dados, chave, autenticado: true });

// ---------- Autorização/RBAC: gestão (rbac:gerenciar) ----------
export const listarCatalogoPermissoes = () =>
  http<PermissaoCatalogo[]>("AUTORIZACAO", "/v1/permissoes", { autenticado: true });

export const listarPapeis = () => http<PapelPermissoes[]>("AUTORIZACAO", "/v1/papeis", { autenticado: true });

export const concederPermissao = (papel: Papel, permissao: string) =>
  http<PapelPermissoes>("AUTORIZACAO", `/v1/papeis/${id(papel)}/permissoes/${id(permissao)}`, {
    metodo: "PUT",
    autenticado: true,
  });

export const removerPermissao = (papel: Papel, permissao: string) =>
  http<PapelPermissoes>("AUTORIZACAO", `/v1/papeis/${id(papel)}/permissoes/${id(permissao)}`, {
    metodo: "DELETE",
    autenticado: true,
  });

export const consultarPapelConta = (contaId: string) =>
  http<PapelConta>("AUTORIZACAO", `/v1/contas/${id(contaId)}/papel`, { autenticado: true });

export interface FiltrosAuditoria {
  papel?: Papel | "";
  permissao?: string;
  conta_id?: string;
  skip?: number;
  limit?: number;
}

export const listarAuditoria = (f: FiltrosAuditoria = {}) =>
  http<RegistroAuditoria[]>("AUTORIZACAO", `/v1/auditoria${consulta({ ...f })}`, { autenticado: true });
