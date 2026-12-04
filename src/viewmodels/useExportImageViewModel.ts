import { useRef, useState } from "react";
import { toPng } from "html-to-image";

/** Exporta um trecho da tela como PNG (equipe, grade de dias ou pontuação) para baixar ou compartilhar. */
export function useExportImageViewModel<T extends HTMLElement = HTMLDivElement>(name: string) {
  const ref = useRef<T>(null);
  const [isExporting, setIsExporting] = useState(false);
  const fileName = `mff-${name}-${new Date().toISOString().slice(0, 10)}.png`;

  const render = async () => {
    if (!ref.current) return null;
    const background = getComputedStyle(document.body).backgroundColor;
    return toPng(ref.current, { pixelRatio: 2, cacheBust: true, backgroundColor: background });
  };

  const exportPng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await render();
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = fileName;
      a.click();
    } finally {
      setIsExporting(false);
    }
  };

  /** Aparelho que compartilha arquivos (celular): abre o menu de compartilhar do sistema. */
  const canShare =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([], fileName, { type: "image/png" })] });

  const sharePng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await render();
      if (!dataUrl) return;
      const blob = await (await fetch(dataUrl)).blob();
      await navigator.share({ files: [new File([blob], fileName, { type: "image/png" })] });
    } catch (e) {
      // Fechar o menu de compartilhar não é erro.
      if (!(e instanceof DOMException && e.name === "AbortError")) throw e;
    } finally {
      setIsExporting(false);
    }
  };

  return { ref, exportPng, sharePng, canShare, isExporting };
}
