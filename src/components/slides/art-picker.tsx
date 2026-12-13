"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { SLIDE_ART, type SlideArt, type SlideArtStyle } from "@/lib/domain/slide-art";
import { ArtThumb } from "./art-thumb";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { ImageIcon, XIcon } from "@/components/icons";

/**
 * Escolha da ilustração do slide: botão com a atual (ou "Sem ilustração"); abre, logo abaixo, a grade com o
 * vocabulário no estilo do deck. Inline, como o seletor de ícones.
 */
export function ArtPicker({
  value,
  variant,
  onChange,
}: {
  value: SlideArt | undefined;
  variant: Exclude<SlideArtStyle, "none">;
  onChange: (art: SlideArt | undefined) => void;
}) {
  const t = useTranslations("session.slides.design.art");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const labelId = useId();

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>{t("label")}</Label>
      <Button
        type="button"
        variant="outline"
        aria-labelledby={labelId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="h-auto w-fit justify-start gap-3 py-2 max-md:min-h-11"
      >
        {value ? (
          <ArtThumb art={value} variant={variant} className="size-8" />
        ) : (
          <ImageIcon aria-hidden className="text-muted-foreground" />
        )}
        <span>{value ? t(`names.${value}`) : t("none")}</span>
      </Button>
      {open ? (
        <div id={panelId} role="group" aria-labelledby={labelId} className="rounded-lg border bg-background p-2">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1">
            <button
              type="button"
              onClick={() => {
                onChange(undefined);
                setOpen(false);
              }}
              title={t("none")}
              aria-label={t("none")}
              aria-pressed={!value}
              className={cn(
                "grid aspect-square place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-5",
                !value && "bg-muted",
              )}
            >
              <XIcon />
            </button>
            {SLIDE_ART.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onChange(name);
                  setOpen(false);
                }}
                title={t(`names.${name}`)}
                aria-label={t(`names.${name}`)}
                aria-pressed={value === name}
                className={cn(
                  "grid aspect-square place-items-center rounded-md outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  value === name && "bg-primary/10 ring-2 ring-primary",
                )}
              >
                <ArtThumb art={name} variant={variant} className="size-9" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
