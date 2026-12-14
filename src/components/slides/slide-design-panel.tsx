"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { designSlidesBatchAction, removeSlideDesignAction, saveSlideDesignAction } from "@/features/slides/design-actions";
import {
  designBatches,
  ORIGINAL_SLIDE,
  SLIDE_THEMES,
  slidePalette,
  slideTexts,
  type DesignedSlide,
  type SlideDesign,
  type SlideTheme,
} from "@/lib/domain/slide-design";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Progress, Skeleton } from "@/components/ui/misc";
import * as m from "motion/react-m";
import { SPRING } from "@/components/motion/presets";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { EditIcon, ImageIcon, MoreIcon, RefreshIcon, SparklesIcon, TrashIcon } from "@/components/icons";
import { DesignedSlideView } from "./designed-slide";
import { SlideIcon } from "./slide-icon";
import { SLIDE_ICON_STYLES, type SlideIconStyle } from "@/lib/domain/slide-icons";
import { SLIDE_ART_STYLES, type SlideArtStyle } from "@/lib/domain/slide-art";
import { ArtThumb } from "./art-thumb";
import { SlideEditDialog } from "./slide-edit-dialog";

/**
 * "Criar versão bonita": a IA desenha cada página (lotes de 3, um por vez, com progresso), o speaker revisa,
 * edita o texto, troca o tema e liga no telão. Cada mudança salva o deck desenhado inteiro.
 */
export function SlideDesignPanel({
  sessionId,
  batch,
  slideUrls,
  initial,
  brandColor,
  live,
}: {
  sessionId: string;
  /** lote de imagens atual (o desenho se refere a ele) */
  batch: string;
  slideUrls: string[];
  initial: SlideDesign | null;
  /** cor da marca, quando a sessão usa "Usar minha marca" */
  brandColor: string | null;
  /** sessão já começou: o telão só pega mudanças ao recarregar */
  live: boolean;
}) {
  const t = useTranslations("session.slides.design");
  const tSlides = useTranslations("session.slides");
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [design, setDesign] = useState<SlideDesign | null>(initial);
  const [theme, setTheme] = useState<SlideTheme>(initial?.theme ?? "placa");
  const [iconStyle, setIconStyle] = useState<SlideIconStyle>(initial?.iconStyle ?? "lucide");
  const [artStyle, setArtStyle] = useState<SlideArtStyle>(initial?.artStyle ?? "material");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // Slides que já voltaram da IA durante a geração (null = ainda não): aparecem na grade um a um.
  const [arriving, setArriving] = useState<(DesignedSlide | null)[] | null>(null);
  const [busySlide, setBusySlide] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const stopRef = useRef(false);
  const count = slideUrls.length;
  const busy = progress !== null || busySlide !== null || pending;
  const palette = slidePalette(theme, brandColor);
  const look = { palette, serif: theme === "papel", iconStyle, artStyle };

  function persist(next: SlideDesign, success?: string) {
    const previous = design;
    setDesign(next);
    startTransition(async () => {
      const result = await saveSlideDesignAction(sessionId, next);
      if (!result.ok) {
        setDesign(previous);
        if (previous) {
          setTheme(previous.theme);
          setIconStyle(previous.iconStyle);
          setArtStyle(previous.artStyle);
        }
        toast.error(result.error);
        return;
      }
      if (success) toast.success(success);
      router.refresh();
    });
  }

  async function generateAll() {
    if (design) {
      const ok = await confirm({
        title: t("regenerateAllConfirmTitle"),
        description: t("regenerateAllConfirmDescription"),
        confirmLabel: t("regenerateAllConfirm"),
      });
      if (!ok) return;
    }
    stopRef.current = false;
    const slides: DesignedSlide[] = Array.from({ length: count }, () => ORIGINAL_SLIDE);
    let done = 0;
    setProgress({ done, total: count });
    setArriving(Array.from({ length: count }, () => null));
    for (const pages of designBatches(count)) {
      if (stopRef.current) break;
      const result = await designSlidesBatchAction(sessionId, { pages });
      if (!result.ok) {
        toast.error(result.error);
        setProgress(null);
        setArriving(null);
        return;
      }
      pages.forEach((page, i) => (slides[page - 1] = result.data.slides[i] ?? ORIGINAL_SLIDE));
      done += pages.length;
      setProgress({ done, total: count });
      setArriving([...slides.map((slide, i) => (i < done ? slide : null))]);
    }
    setProgress(null);
    setArriving(null);
    if (stopRef.current) {
      toast(t("stopped"));
      return;
    }
    persist({ version: 1, batch, theme, iconStyle, artStyle, enabled: true, slides }, t("created"));
  }

  async function regenerate(index: number) {
    if (!design) return;
    setBusySlide(index);
    const result = await designSlidesBatchAction(sessionId, { pages: [index + 1] });
    setBusySlide(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const slides = design.slides.map((s, i) => (i === index ? (result.data.slides[0] ?? s) : s));
    persist({ ...design, slides }, t("regenerated", { number: index + 1 }));
  }

  function replaceSlide(index: number, slide: DesignedSlide) {
    if (!design) return;
    persist({ ...design, slides: design.slides.map((s, i) => (i === index ? slide : s)) });
  }

  function chooseTheme(next: SlideTheme) {
    setTheme(next);
    if (design && design.theme !== next) persist({ ...design, theme: next });
  }

  function chooseArtStyle(next: SlideArtStyle) {
    setArtStyle(next);
    if (design && design.artStyle !== next) persist({ ...design, artStyle: next });
  }

  function chooseIconStyle(next: SlideIconStyle) {
    setIconStyle(next);
    if (design && design.iconStyle !== next) persist({ ...design, iconStyle: next });
  }

  async function remove() {
    const ok = await confirm({
      title: t("removeConfirmTitle"),
      description: t("removeConfirmDescription"),
      confirmLabel: t("remove"),
      destructive: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await removeSlideDesignAction(sessionId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDesign(null);
      toast.success(t("removed"));
      router.refresh();
    });
  }

  const themePicker = (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{t("theme")}</legend>
      <div className="grid max-w-xl grid-cols-4 gap-2 max-sm:gap-1.5">
        {SLIDE_THEMES.map((id) => {
          const p = slidePalette(id, brandColor);
          return (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-1.5 text-xs transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40",
                theme === id ? "border-primary" : "hover:border-foreground/30",
                busy && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name="slide-theme"
                value={id}
                checked={theme === id}
                disabled={busy}
                onChange={() => chooseTheme(id)}
                className="sr-only"
              />
              {/* Amostra: fundo, título e o traço de destaque do tema. */}
              <span aria-hidden className="flex aspect-video flex-col justify-end gap-1 rounded-md p-2" style={{ background: p.background }}>
                <span className="block h-1.5 w-3/4 rounded-full" style={{ background: p.foreground }} />
                <span className="block h-1 w-1/2 rounded-full" style={{ background: p.muted }} />
                <span className="mt-1 block h-1 w-1/4 rounded-full" style={{ background: p.accent }} />
              </span>
              <span className={cn("px-0.5 pb-0.5", theme === id && "font-semibold")}>{t(`themes.${id}`)}</span>
            </label>
          );
        })}
      </div>
      {brandColor ? <p className="text-xs text-muted-foreground">{t("brandNote")}</p> : null}
    </fieldset>
  );

  // Estilo das ilustrações: a amostra mostra a mesma ilustração em cada estilo.
  const artPicker = (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{t("artStyle")}</legend>
      <div className="grid max-w-xl grid-cols-4 gap-2 max-sm:grid-cols-2 max-sm:gap-1.5">
        {SLIDE_ART_STYLES.map((id) => (
          <label
            key={id}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs leading-tight transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40 max-md:min-h-11",
              artStyle === id ? "border-primary font-semibold" : "hover:border-foreground/30",
              busy && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name="slide-art-style"
              value={id}
              checked={artStyle === id}
              disabled={busy}
              onChange={() => chooseArtStyle(id)}
              className="sr-only"
            />
            {id === "none" ? (
              <span aria-hidden className="grid size-6 place-items-center text-muted-foreground">—</span>
            ) : (
              <ArtThumb art="rocket" variant={id} className="size-6" />
            )}
            <span className="min-w-0">{t(`artStyles.${id}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  // Estilo dos ícones: a amostra mostra o mesmo ícone em cada estilo.
  const iconPicker = (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{t("iconStyle")}</legend>
      <div className="grid max-w-xl grid-cols-3 gap-2 max-sm:gap-1.5">
        {SLIDE_ICON_STYLES.map((id) => (
          <label
            key={id}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs leading-tight transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40 max-md:min-h-11",
              iconStyle === id ? "border-primary font-semibold" : "hover:border-foreground/30",
              busy && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name="slide-icon-style"
              value={id}
              checked={iconStyle === id}
              disabled={busy}
              onChange={() => chooseIconStyle(id)}
              className="sr-only"
            />
            {id === "none" ? (
              <span aria-hidden className="grid size-5 place-items-center text-muted-foreground">—</span>
            ) : (
              <span className="flex gap-1 text-primary">
                <SlideIcon name="rocket" variant={id} className="size-5" />
              </span>
            )}
            <span className="min-w-0">{t(`iconStyles.${id}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const progressBar = progress ? (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span>{t("generating", { done: Math.min(progress.done + 1, progress.total), total: progress.total })}</span>
        <Button variant="ghost" size="sm" onClick={() => (stopRef.current = true)}>
          {t("stop")}
        </Button>
      </div>
      <Progress value={(progress.done / progress.total) * 100} />
      {arriving ? (
        <ol className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
          {arriving.map((slide, index) => (
            <li key={index} className="overflow-hidden rounded-lg border">
              {slide ? (
                // Chegou da IA: entra com mola no lugar do esqueleto.
                <m.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING.soft}>
                  <DesignedSlideView slide={slide} design={look} originalUrl={slideUrls[index]} alt="" />
                </m.div>
              ) : (
                <Skeleton className="aspect-video w-full rounded-none" />
              )}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  ) : null;

  if (!design) {
    return (
      <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground max-md:p-4" aria-labelledby="slide-design-title">
        {confirmDialog}
        <div className="flex flex-col gap-1">
          <h3 id="slide-design-title" className="flex items-center gap-2 font-semibold [&_svg]:size-4">
            <SparklesIcon aria-hidden /> {t("title")}
          </h3>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("description")}</p>
        </div>
        {themePicker}
        {iconPicker}
        {artPicker}
        {progressBar ?? (
          <div className="flex flex-col gap-2">
            <Button onClick={generateAll} disabled={busy} className="w-fit max-md:w-full">
              <SparklesIcon /> {t("create")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("privacy")}</p>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5 rounded-xl border bg-card p-5 text-card-foreground max-md:p-4" aria-labelledby="slide-design-title">
      {confirmDialog}
      {editing !== null && design.slides[editing] ? (
        <SlideEditDialog
          key={editing}
          number={editing + 1}
          slide={design.slides[editing]}
          look={look}
          onClose={() => setEditing(null)}
          onSave={(slide) => {
            replaceSlide(editing, slide);
            setEditing(null);
          }}
        />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="slide-design-title" className="flex items-center gap-2 font-semibold [&_svg]:size-4">
            <SparklesIcon aria-hidden /> {t("title")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("reviewHint")}</p>
        </div>
        <div className="flex flex-wrap gap-2 max-md:grid max-md:w-full max-md:grid-cols-1">
          <Button variant="outline" disabled={busy} onClick={generateAll} className="max-md:h-11">
            <RefreshIcon /> {t("regenerateAll")}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={remove} className="max-md:h-11">
            <TrashIcon /> {t("remove")}
          </Button>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 max-md:min-h-11">
        <input
          type="checkbox"
          checked={design.enabled}
          disabled={busy}
          onChange={(e) => persist({ ...design, enabled: e.target.checked })}
          className="mt-0.5 size-4 shrink-0 accent-primary max-md:size-5"
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{t("useOnScreen")}</span>
          <span className="text-xs text-muted-foreground">{design.enabled ? t("useOnScreenOn") : t("useOnScreenOff")}</span>
          {live ? <span className="text-xs text-muted-foreground">{t("liveNote")}</span> : null}
        </span>
      </label>

      {themePicker}
      {iconPicker}
      {artPicker}
      {progressBar}

      {/* Gerando de novo: a grade de cima (que vai se preenchendo) substitui esta até o fim. */}
      <ol className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", arriving && "hidden")}>
        {design.slides.map((slide, index) => {
          const isOriginal = slide.layout === "original";
          const alt = t("slideAlt", { number: index + 1, text: slideTexts(slide).join(". ") || tSlides("slideAlt", { number: index + 1 }) });
          return (
            <li key={index} className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={busy || isOriginal}
                onClick={() => setEditing(index)}
                aria-label={isOriginal ? alt : `${t("editText")}: ${alt}`}
                className={cn(
                  "relative overflow-hidden rounded-lg border text-left outline-none transition-opacity focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  !isOriginal && "hover:border-foreground/30",
                  busySlide === index && "animate-pulse opacity-60",
                )}
              >
                <DesignedSlideView slide={slide} design={look} originalUrl={slideUrls[index]} alt={alt} />
                {isOriginal ? (
                  <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[11px] font-medium [&_svg]:size-3">
                    <ImageIcon aria-hidden /> {t("originalBadge")}
                  </span>
                ) : null}
              </button>
              <div className="flex min-h-8 items-center justify-between gap-1 max-md:min-h-11">
                <span className="truncate font-display text-xs text-muted-foreground">
                  {tSlides("slideLabel", { number: index + 1 })} · {t(`layouts.${slide.layout}`)}
                </span>
                <Menu
                  label={t("slideMenu", { number: index + 1 })}
                  trigger={<MoreIcon />}
                  triggerClassName="-mr-2 h-8 px-2 text-muted-foreground max-md:h-11"
                  items={[
                    ...(isOriginal ? [] : [{ label: t("editText"), icon: <EditIcon />, onSelect: () => setEditing(index), disabled: busy }]),
                    { label: t("regenerate"), icon: <RefreshIcon />, onSelect: () => void regenerate(index), disabled: busy },
                    ...(isOriginal
                      ? []
                      : [{ label: t("useOriginal"), icon: <ImageIcon />, onSelect: () => replaceSlide(index, ORIGINAL_SLIDE), disabled: busy }]),
                  ]}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
