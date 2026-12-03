import { Big_Shoulders, Plus_Jakarta_Sans, Saira } from "next/font/google";

/**
 * Design system v2: Big Shoulders (antiga "Big Shoulders Display"; o eixo opsz em 72 dá o corte
 * Display) em títulos, nomes e números; Plus Jakarta Sans no resto.
 */
export const displayFont = Big_Shoulders({ subsets: ["latin"], variable: "--font-display", axes: ["opsz"] });
export const bodyFont = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body" });

/** Fonte do Alliance Score Tracker (swordtabelas), usada só no cartão dele em /sites-da-alianca. */
export const sairaFont = Saira({ subsets: ["latin"], weight: ["600", "800"], style: ["normal", "italic"], preload: false });
