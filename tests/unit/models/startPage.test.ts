import { describe, expect, it } from "vitest";
import { START_PAGE_KEY, START_PAGE_SCRIPT, START_PAGE_SESSION_KEY, startRedirect } from "@/models/rules/startPage";

describe("startRedirect", () => {
  it("leva a raiz para a página escolhida, mantendo o idioma", () => {
    expect(startRedirect("/", "", "", "/ciclo")).toBe("/ciclo");
    expect(startRedirect("/en", "", "", "/ciclo")).toBe("/en/ciclo");
    expect(startRedirect("/es/", "", "", "/ciclo")).toBe("/es/ciclo");
  });

  it("não redireciona sem escolha, com Hoje, valor inválido, outra página ou link com parâmetros", () => {
    expect(startRedirect("/", "", "", null)).toBeNull();
    expect(startRedirect("/", "", "", "/")).toBeNull();
    expect(startRedirect("/", "", "", "/admin")).toBeNull();
    expect(startRedirect("/", "", "", "/rotacoes")).toBeNull();
    expect(startRedirect("/rotacoes", "", "", "/ciclo")).toBeNull();
    expect(startRedirect("/", "", "#dia-5", "/ciclo")).toBeNull();
    expect(startRedirect("/", "?x=1", "", "/ciclo")).toBeNull();
  });
});

/** Roda o script do <head> com uma aba simulada e devolve para onde ele mandou (ou null). */
function runScript(pathname: string, stored: string | null, session: Record<string, string> = {}, hash = "") {
  const local: Record<string, string> = stored ? { [START_PAGE_KEY]: stored } : {};
  let replaced: string | null = null;
  const storage = (data: Record<string, string>) => ({ getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) });
  new Function("localStorage", "sessionStorage", "location", START_PAGE_SCRIPT)(storage(local), storage(session), {
    pathname,
    search: "",
    hash,
    replace: (url: string) => void (replaced = url),
  });
  return replaced;
}

describe("START_PAGE_SCRIPT", () => {
  it("redireciona só na primeira página aberta da aba", () => {
    const session: Record<string, string> = {};
    expect(runScript("/", "/ciclo", session)).toBe("/ciclo");
    expect(session[START_PAGE_SESSION_KEY]).toBe("1");
    expect(runScript("/", "/ciclo", session)).toBeNull();
  });

  it("respeita idioma, link de dia e a escolha Hoje", () => {
    expect(runScript("/en", "/ciclo")).toBe("/en/ciclo");
    expect(runScript("/", "/ciclo", {}, "#dia-3")).toBeNull();
    expect(runScript("/", null)).toBeNull();
    expect(runScript("/ciclo", "/ciclo")).toBeNull();
    // Escolha antiga que deixou de existir: fica em Hoje.
    expect(runScript("/", "/estatisticas")).toBeNull();
  });
});
