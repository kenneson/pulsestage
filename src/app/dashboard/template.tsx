"use client";

import * as m from "motion/react-m";
import { EASE_OUT } from "@/components/motion/presets";

/**
 * Troca de página no painel: o conteúdo novo sobe de leve e aparece (o template remonta a cada rota; a barra
 * lateral, no layout, fica parada). Com movimento reduzido, o MotionProvider tira o deslocamento.
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return (
    <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: EASE_OUT }}>
      {children}
    </m.div>
  );
}
