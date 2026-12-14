"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DESIGN_LIMITS as L, designedSlideSchema, type DeckDesign, type DesignedSlide } from "@/lib/domain/slide-design";
import type { SlideIcon as SlideIconKey } from "@/lib/domain/slide-icons";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";
import { PlusIcon, TrashIcon, XIcon } from "@/components/icons";
import { DesignedSlideView } from "./designed-slide";
import { IconPicker } from "./icon-picker";
import { ArtPicker } from "./art-picker";

/** Linhas de um textarea → itens (sem linhas vazias). */
function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

type Bullet = { text: string; icon?: SlideIconKey };

/**
 * Edição do texto e dos ícones de um slide desenhado, com prévia ao lado. O layout fica (para trocar,
 * "Gerar este de novo"). Nada é salvo até "Salvar slide"; o schema do domínio confere vazios e limites.
 */
export function SlideEditDialog({
  number,
  slide,
  look,
  onClose,
  onSave,
}: {
  number: number;
  slide: DesignedSlide;
  look: Pick<DeckDesign, "palette" | "serif" | "iconStyle" | "artStyle">;
  onClose: () => void;
  onSave: (slide: DesignedSlide) => void;
}) {
  const t = useTranslations("session.slides.design");
  const tActions = useTranslations("common.actions");
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<DesignedSlide>(slide);
  // Colunas: textarea com um tópico por linha, guardado como digitado até salvar.
  const [raw, setRaw] = useState<Record<string, string>>(() => initialRaw(slide));
  const [invalid, setInvalid] = useState(false);
  // Na edição, os ícones aparecem mesmo com o deck em "Sem ícones" (no estilo traço).
  const variant = look.iconStyle === "material" ? "material" : "lucide";
  const artVariant = look.artStyle === "none" ? "material" : look.artStyle;
  // Capa, seção, frase e tópicos aceitam uma ilustração ao lado do texto.
  const artField =
    draft.layout === "cover" || draft.layout === "section" || draft.layout === "statement" || draft.layout === "bullets" ? (
      <ArtPicker value={draft.art} variant={artVariant} onChange={(art) => set({ art })} />
    ) : null;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const candidate = withRaw(draft, raw);
  const parsed = designedSlideSchema.safeParse(candidate);

  function set(patch: Record<string, unknown>) {
    setInvalid(false);
    setDraft((current) => ({ ...current, ...patch }) as DesignedSlide);
  }

  function setText(key: string, value: string) {
    setInvalid(false);
    setRaw((current) => ({ ...current, [key]: value }));
  }

  function save() {
    if (!parsed.success) {
      setInvalid(true);
      return;
    }
    onSave(parsed.data);
    ref.current?.close();
  }

  const text = (key: string, label: string, value: string | undefined, max: number, onChange: (v: string) => void) => (
    <Field key={key}>
      <Label htmlFor={`slide-edit-${key}`}>{label}</Label>
      <Input id={`slide-edit-${key}`} value={value ?? ""} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
  const optional = (value: string) => (value.trim() ? value : undefined);
  const picker = (value: SlideIconKey | undefined, label: string, onChange: (icon: SlideIconKey | undefined) => void) => (
    <IconPicker value={value} variant={variant} label={label} onChange={onChange} />
  );

  let fields: React.ReactNode = null;
  switch (draft.layout) {
    case "cover":
      fields = (
        <>
          {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: v }))}
          {text("subtitle", t("edit.subtitle"), draft.subtitle, L.subtitle, (v) => set({ subtitle: optional(v) }))}
          {text("meta", t("edit.meta"), draft.meta, L.meta, (v) => set({ meta: optional(v) }))}
        </>
      );
      break;
    case "section":
      fields = (
        <>
          <div className="grid grid-cols-[auto_1fr] items-end gap-2">
            {picker(draft.icon, draft.title, (icon) => set({ icon }))}
            {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: v }))}
          </div>
          {text("subtitle", t("edit.subtitle"), draft.subtitle, L.subtitle, (v) => set({ subtitle: optional(v) }))}
        </>
      );
      break;
    case "bullets": {
      const bullets: Bullet[] = draft.bullets;
      const setBullet = (i: number, patch: Partial<Bullet>) => set({ bullets: bullets.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
      fields = (
        <>
          {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: v }))}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("edit.bulletList")}</legend>
            {bullets.map((bullet, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                {picker(bullet.icon, bullet.text || t("edit.bulletN", { number: i + 1 }), (icon) => setBullet(i, { icon }))}
                <Input
                  aria-label={t("edit.bulletN", { number: i + 1 })}
                  value={bullet.text}
                  maxLength={L.bullet}
                  onChange={(e) => setBullet(i, { text: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("edit.removeBullet", { number: i + 1 })}
                  disabled={bullets.length <= 1}
                  onClick={() => set({ bullets: bullets.filter((_, j) => j !== i) })}
                  className="size-10 px-0 text-muted-foreground max-md:size-11"
                >
                  <TrashIcon />
                </Button>
              </div>
            ))}
            {bullets.length < L.bullets ? (
              <Button type="button" variant="outline" size="sm" className="w-fit max-md:h-11" onClick={() => set({ bullets: [...bullets, { text: "" }] })}>
                <PlusIcon /> {t("edit.addBullet")}
              </Button>
            ) : null}
          </fieldset>
        </>
      );
      break;
    }
    case "statement":
      fields = (
        <>
          <Field>
            <Label htmlFor="slide-edit-text">{t("edit.text")}</Label>
            <Textarea id="slide-edit-text" rows={4} maxLength={L.statement} value={draft.text} onChange={(e) => set({ text: e.target.value })} />
          </Field>
          {text("attribution", t("edit.attribution"), draft.attribution, L.attribution, (v) => set({ attribution: optional(v) }))}
        </>
      );
      break;
    case "stats":
      fields = (
        <>
          {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: optional(v) }))}
          {draft.items.map((item, i) => (
            <fieldset key={i} className="grid grid-cols-[auto_8rem_1fr] items-end gap-2 max-sm:grid-cols-[auto_1fr]">
              <legend className="mb-2 text-sm font-medium">{t("edit.item", { number: i + 1 })}</legend>
              {picker(item.icon, item.label, (icon) => set({ items: draft.items.map((it, j) => (j === i ? { ...it, icon } : it)) }))}
              {text(`value${i}`, t("edit.value"), item.value, L.statValue, (v) =>
                set({ items: draft.items.map((it, j) => (j === i ? { ...it, value: v } : it)) }),
              )}
              <div className="max-sm:col-span-2">
                {text(`label${i}`, t("edit.label"), item.label, L.statLabel, (v) =>
                  set({ items: draft.items.map((it, j) => (j === i ? { ...it, label: v } : it)) }),
                )}
              </div>
            </fieldset>
          ))}
        </>
      );
      break;
    case "columns":
      fields = (
        <>
          {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: v }))}
          {draft.columns.map((column, i) => (
            <fieldset key={i} className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">{t("edit.column", { number: i + 1 })}</legend>
              <div className="grid grid-cols-[auto_1fr] items-end gap-2">
                {picker(column.icon, column.heading, (icon) => set({ columns: draft.columns.map((c, j) => (j === i ? { ...c, icon } : c)) }))}
                {text(`heading${i}`, t("edit.heading"), column.heading, L.heading, (v) =>
                  set({ columns: draft.columns.map((c, j) => (j === i ? { ...c, heading: v } : c)) }),
                )}
              </div>
              <Field>
                <Label htmlFor={`slide-edit-col${i}`}>{t("edit.bullets")}</Label>
                <Textarea id={`slide-edit-col${i}`} rows={3} value={raw[`col${i}`] ?? ""} onChange={(e) => setText(`col${i}`, e.target.value)} />
              </Field>
            </fieldset>
          ))}
        </>
      );
      break;
    case "steps":
      fields = (
        <>
          {text("title", t("edit.fieldTitle"), draft.title, L.title, (v) => set({ title: v }))}
          {draft.steps.map((step, i) => (
            <fieldset key={i} className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">{t("edit.step", { number: i + 1 })}</legend>
              <div className="grid grid-cols-[auto_1fr] items-end gap-2">
                {picker(step.icon, step.heading, (icon) => set({ steps: draft.steps.map((s, j) => (j === i ? { ...s, icon } : s)) }))}
                {text(`stepHeading${i}`, t("edit.heading"), step.heading, L.heading, (v) =>
                  set({ steps: draft.steps.map((s, j) => (j === i ? { ...s, heading: v } : s)) }),
                )}
              </div>
              {text(`stepText${i}`, t("edit.stepText"), step.text, L.stepText, (v) =>
                set({ steps: draft.steps.map((s, j) => (j === i ? { ...s, text: optional(v) } : s)) }),
              )}
            </fieldset>
          ))}
        </>
      );
      break;
    case "original":
      fields = null;
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="slide-edit-title"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-5xl overflow-hidden rounded-xl border bg-card p-0 text-card-foreground shadow-lg backdrop:bg-black/50 max-md:mb-0 max-md:max-h-[calc(100dvh-1.5rem)] max-md:w-full max-md:max-w-none max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0"
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-start justify-between gap-3 border-b p-6 max-md:p-4">
          <div className="flex flex-col gap-1">
            <h2 id="slide-edit-title" className="font-semibold">
              {t("edit.title", { number })}
            </h2>
            <p className="text-sm text-muted-foreground">{t("edit.layout", { layout: t(`layouts.${draft.layout}`) })}</p>
          </div>
          <Button variant="ghost" size="sm" aria-label={tActions("close")} onClick={() => ref.current?.close()} className="-mr-2 max-md:size-11">
            <XIcon />
          </Button>
        </div>
        {/* Duas colunas só a partir de 1024 px; abaixo, a prévia vai para cima e fica presa enquanto os campos rolam. */}
        <div className="grid min-h-0 gap-6 overflow-y-auto p-6 lg:grid-cols-[1fr_1.2fr] max-lg:gap-4 max-md:p-4">
          <div className="flex flex-col gap-4">
            {fields}
            {artField}
          </div>
          <div className="flex flex-col gap-2 lg:sticky lg:top-0 lg:self-start max-lg:sticky max-lg:-top-4 max-lg:z-10 max-lg:order-first max-lg:-mx-1 max-lg:bg-card max-lg:px-1 max-lg:pb-2 max-lg:pt-1 md:max-lg:-top-6">
            <span className="text-sm font-medium">{t("edit.preview")}</span>
            {/* No tablet, a prévia presa fica menor para sobrar espaço aos campos. */}
            <div className="overflow-hidden rounded-lg border md:max-lg:mx-auto md:max-lg:w-full md:max-lg:max-w-sm">
              {/* Na edição, a ilustração aparece mesmo com o deck em "Sem ilustrações". */}
              <DesignedSlideView
                slide={parsed.success ? parsed.data : candidate}
                design={{ ...look, artStyle: artVariant }}
                alt={t("edit.preview")}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t p-6 max-md:p-4">
          {invalid ? <Alert>{t("edit.invalid")}</Alert> : null}
          <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
            <Button variant="outline" onClick={() => ref.current?.close()} className="max-md:h-11">
              {tActions("cancel")}
            </Button>
            <Button onClick={save} className="max-md:h-11">
              {t("edit.save")}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function initialRaw(slide: DesignedSlide): Record<string, string> {
  if (slide.layout === "columns") return Object.fromEntries(slide.columns.map((c, i) => [`col${i}`, c.bullets.join("\n")]));
  return {};
}

/** Junta os textareas das colunas (um item por linha) e tira tópicos vazios. */
function withRaw(slide: DesignedSlide, raw: Record<string, string>): DesignedSlide {
  if (slide.layout === "bullets") return { ...slide, bullets: slide.bullets.filter((b) => b.text.trim()) };
  if (slide.layout === "columns") {
    return { ...slide, columns: slide.columns.map((c, i) => ({ ...c, bullets: lines(raw[`col${i}`] ?? "") })) };
  }
  return slide;
}
