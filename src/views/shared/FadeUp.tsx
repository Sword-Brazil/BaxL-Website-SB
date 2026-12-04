import type { ComponentProps } from "react";
import { motion } from "motion/react";

/** Curva e passo da entrada em sequência (design system v2: --ease-out e ~60ms entre itens). */
export const FADE_UP_EASE = [0.2, 0.8, 0.2, 1] as const;
export const FADE_UP_STEP = 0.06;

/**
 * Surge de baixo para cima com fade. `order` define a vez na sequência (0, 1, 2…): cada item espera
 * o anterior por FADE_UP_STEP. A animação roda ao montar; troque a `key` para repetir. Quem pediu
 * menos movimento no aparelho recebe só o fade (MotionConfig reducedMotion="user" no _app).
 */
export function FadeUp({ order = 0, delay = 0, ...props }: ComponentProps<typeof motion.div> & { order?: number; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: FADE_UP_EASE, delay: delay + order * FADE_UP_STEP }}
      {...props}
    />
  );
}

/** Mesmo efeito num item de lista (os cards de personagem). */
export function FadeUpItem({ order = 0, delay = 0, ...props }: ComponentProps<typeof motion.li> & { order?: number; delay?: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: FADE_UP_EASE, delay: delay + order * FADE_UP_STEP }}
      {...props}
    />
  );
}
