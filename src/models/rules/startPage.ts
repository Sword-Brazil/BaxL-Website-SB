/**
 * Página inicial escolhida pela pessoa (neste aparelho): o site abre nela em vez de "Hoje".
 * Vale só ao abrir o site (nova aba, favorito, ícone do app); navegar para "Hoje" depois continua normal.
 */
export const START_PAGES = ["/", "/ciclo", "/rotacoes", "/minhas-pontuacoes", "/estatisticas"] as const;
export type StartPage = (typeof START_PAGES)[number];

export const START_PAGE_KEY = "mff-start-page";
/** Marca (por aba) que o site já foi aberto: recarregar ou voltar para "Hoje" não redireciona. */
export const START_PAGE_SESSION_KEY = "mff-start-page-applied";

export function isStartPage(value: unknown): value is StartPage {
  return typeof value === "string" && (START_PAGES as readonly string[]).includes(value);
}

/**
 * Para onde ir ao abrir o site em `pathname` (+ `search`/`hash`), ou null para ficar.
 * Só redireciona a raiz ("/", "/en", "/es", "/pt-BR") sem parâmetros: um link para um dia (#dia-5)
 * ou outra página é respeitado.
 */
export function startRedirect(pathname: string, search: string, hash: string, stored: string | null): string | null {
  if (!isStartPage(stored) || stored === "/" || search || hash) return null;
  const m = pathname.match(/^(\/(?:pt-BR|en|es))?\/?$/);
  if (!m) return null;
  return `${m[1] ?? ""}${stored}`;
}

/** Lê a página salva (null sem armazenamento, ex.: aba privada). */
export function readStartPage(): StartPage {
  try {
    const value = localStorage.getItem(START_PAGE_KEY);
    return isStartPage(value) ? value : "/";
  } catch {
    return "/";
  }
}

export function saveStartPage(page: StartPage) {
  try {
    if (page === "/") localStorage.removeItem(START_PAGE_KEY);
    else localStorage.setItem(START_PAGE_KEY, page);
  } catch {
    // Sem armazenamento: a escolha não fica salva.
  }
}

/**
 * Roda no <head> antes da primeira pintura: na primeira página aberta nesta aba, se for a raiz,
 * troca para a página inicial escolhida (sem mostrar "Hoje" antes).
 */
export const START_PAGE_SCRIPT = `try{if(!sessionStorage.getItem("${START_PAGE_SESSION_KEY}")){sessionStorage.setItem("${START_PAGE_SESSION_KEY}","1");var p=localStorage.getItem("${START_PAGE_KEY}"),l=location;if(${JSON.stringify(START_PAGES.filter((p) => p !== "/"))}.indexOf(p)>=0&&!l.search&&!l.hash){var m=l.pathname.match(/^(\\/(?:pt-BR|en|es))?\\/?$/);if(m)l.replace((m[1]||"")+p)}}}catch(e){}`;
