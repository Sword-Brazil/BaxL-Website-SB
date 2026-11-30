import { Inter, Oxanium, Saira } from "next/font/google";

export const displayFont = Oxanium({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"] });
export const bodyFont = Inter({ subsets: ["latin"], variable: "--font-body" });

/** Fonte do Alliance Score Tracker (swordtabelas), usada só no cartão dele em /sites-da-alianca. */
export const sairaFont = Saira({ subsets: ["latin"], weight: ["600", "800"], style: ["normal", "italic"], preload: false });
