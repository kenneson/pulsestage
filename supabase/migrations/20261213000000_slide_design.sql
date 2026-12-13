-- =============================================================================
-- Versão desenhada dos slides ("Criar versão bonita").
-- slide_texts: texto de cada página do PDF, extraído no navegador junto com as imagens (array de strings,
--   na ordem dos slides). É o que a IA lê; o PDF continua nunca saindo do computador do speaker.
-- slide_design: layout e textos de cada slide + tema (formato em src/lib/domain/slide-design.ts),
--   ligado a um lote de imagens (slides_batch). Trocar o PDF deixa o desenho para trás.
-- Escrita só pelo dono (RLS de sessions); o telão lê pelo servidor.
-- =============================================================================

alter table public.sessions
  add column slide_texts  jsonb,
  add column slide_design jsonb,
  add constraint sessions_slide_texts_shape check (
    slide_texts is null or (jsonb_typeof(slide_texts) = 'array' and pg_column_size(slide_texts) < 600000)
  ),
  add constraint sessions_slide_design_shape check (
    slide_design is null or (jsonb_typeof(slide_design) = 'object' and pg_column_size(slide_design) < 600000)
  );

comment on column public.sessions.slide_texts is 'Texto de cada página do PDF (array), extraído no navegador.';
comment on column public.sessions.slide_design is 'Versão desenhada dos slides: tema, lote e um layout por página.';
