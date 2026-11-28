import { useCallback, useEffect, useState } from "react";
import { ErroApi, explicarErro } from "./api";

/**
 * Carrega dados para uma chave (ex.: o id da rota ou os filtros). Enquanto a chave
 * nova não termina de carregar, `dados` fica null: a tela não mostra o resultado antigo.
 */
export function useCarga<T>(chave: string, carregar: () => Promise<T>, mensagemDeErro: string) {
  const [estado, setEstado] = useState<{ chave: string; dados: T | null; erro: string } | null>(null);

  useEffect(() => {
    let ativo = true;
    carregar()
      .then((dados) => ativo && setEstado({ chave, dados, erro: "" }))
      .catch((e) => ativo && setEstado({ chave, dados: null, erro: explicarErro(e, mensagemDeErro) }));
    return () => {
      ativo = false;
    };
    // A chave identifica a carga: `carregar` muda a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const atual = estado?.chave === chave ? estado : null;
  const setDados = useCallback((dados: T) => setEstado({ chave, dados, erro: "" }), [chave]);
  return { dados: atual?.dados ?? null, erro: atual?.erro ?? "", carregando: atual === null, setDados };
}

/**
 * Envio de um cadastro com Idempotency-Key.
 *
 * O Perfis grava o perfil antes de criar a credencial no Auth e o papel no RBAC. Se essa
 * segunda parte falha, o perfil fica pendente e só é retomado com a mesma chave e os mesmos
 * dados; a mesma chave com outros dados recebe 409. Por isso a chave é ligada aos dados
 * enviados (sem a senha, como no Perfis): repetir os mesmos dados reaproveita a chave,
 * mesmo depois de recarregar a página, e dados diferentes recebem uma chave nova.
 */
export function useEnvioIdempotente(nome: string) {
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const armazenadas = `identidade.idempotencia.${nome}`;

  async function enviar<D extends object, T>(dados: D, operacao: (dados: D, chave: string) => Promise<T>): Promise<T | null> {
    setErro("");
    setEnviando(true);
    const chaves = lerChaves(armazenadas);
    const impressao = await impressaoDos(dados);
    const chave = chaves[impressao] ?? crypto.randomUUID();
    gravarChaves(armazenadas, { ...chaves, [impressao]: chave });
    try {
      const resultado = await operacao(dados, chave);
      const restantes = lerChaves(armazenadas);
      delete restantes[impressao];
      gravarChaves(armazenadas, restantes);
      return resultado;
    } catch (e) {
      const texto = explicarErro(e, "Não foi possível concluir o cadastro.");
      const mensagem = /[.!?]$/.test(texto) ? texto : `${texto}.`;
      const outraTentativa = Object.keys(chaves).some((k) => k !== impressao);
      setErro(
        e instanceof ErroApi && e.status >= 500
          ? `${mensagem} Tente de novo com os mesmos dados: o cadastro continua de onde parou.`
          : e instanceof ErroApi && e.status === 409 && outraTentativa
            ? `${mensagem} Se uma tentativa anterior deu erro, envie de novo os dados daquela tentativa para concluir o cadastro.`
            : mensagem,
      );
      return null;
    } finally {
      setEnviando(false);
    }
  }

  return { erro, setErro, enviando, enviar };
}

// Resumo SHA-256 dos dados sem a senha: guarda na aba só o resumo, não os dados pessoais.
async function impressaoDos(dados: object): Promise<string> {
  const texto = JSON.stringify(dados, (campo, valor: unknown) => (campo === "senha" ? undefined : valor));
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, "0")).join("");
}

function lerChaves(armazenadas: string): Record<string, string> {
  try {
    const v = JSON.parse(sessionStorage.getItem(armazenadas) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function gravarChaves(armazenadas: string, chaves: Record<string, string>) {
  try {
    if (Object.keys(chaves).length) sessionStorage.setItem(armazenadas, JSON.stringify(chaves));
    else sessionStorage.removeItem(armazenadas);
  } catch {
    /* sem armazenamento: vale só nesta página */
  }
}
