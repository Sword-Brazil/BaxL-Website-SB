import { Head, Html, Main, NextScript } from "next/document";
import { START_PAGE_SCRIPT } from "@/models/rules/startPage";
import { FONT_SIZE_SCRIPT } from "@/views/layout/FontSizeMenu";

// O atributo `lang` do <html> é definido pelo Next a partir do locale (i18n do Pages Router).
export default function Document() {
  return (
    <Html>
      <Head>
        <link rel="icon" href="/brand/logo-favicon.png" />
        <link rel="apple-touch-icon" href="/brand/logo-apple-touch.png" />
        <meta name="theme-color" content="#0f1720" />
        {/* App instalável (PWA): ícone na tela inicial, abre em tela cheia, sem a barra do navegador. */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Sword Brasil" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        {/* Aplica o tamanho de fonte salvo antes da primeira pintura, para a tela não "pular". */}
        <script dangerouslySetInnerHTML={{ __html: FONT_SIZE_SCRIPT }} />
        {/* Ao abrir o site na raiz, vai direto para a página inicial escolhida (Menu da conta). */}
        <script dangerouslySetInnerHTML={{ __html: START_PAGE_SCRIPT }} />
      </Head>
      <body className="min-h-dvh antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
