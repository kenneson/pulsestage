"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { SLIDE_ICONS, type SlideIcon as SlideIconKey, type SlideIconStyle } from "@/lib/domain/slide-icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { XIcon } from "@/components/icons";
import { SlideIcon } from "./slide-icon";

/**
 * Escolha do ícone de um item do slide: botão com o ícone atual; abre, logo abaixo, a grade com o vocabulário
 * (no estilo do deck) e "Sem ícone". Inline, sem camada flutuante: funciona dentro do diálogo e no celular.
 */
export function IconPicker({
  value,
  variant,
  label,
  onChange,
}: {
  value: SlideIconKey | undefined;
  variant: Exclude<SlideIconStyle, "none">;
  /** nome do item (para o leitor de tela: "Ícone de: …") */
  label: string;
  onChange: (icon: SlideIconKey | undefined) => void;
}) {
  const t = useTranslations("session.slides.design.icons");
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="contents">
      <Button
        type="button"
        variant="outline"
        aria-label={t("pick", { item: label })}
        title={value ? t(`names.${value}`) : t("none")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn("size-10 shrink-0 px-0 max-md:size-11", value ? "text-primary" : "text-muted-foreground")}
      >
        {value ? <SlideIcon name={value} variant={variant} className="size-5" /> : <span aria-hidden>+</span>}
      </Button>
      {open ? (
        <div id={panelId} role="group" aria-label={t("pick", { item: label })} className="order-last col-span-full rounded-lg border bg-background p-2">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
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
                "grid aspect-square place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-4",
                !value && "bg-muted",
              )}
            >
              <XIcon />
            </button>
            {SLIDE_ICONS.map((name) => (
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
                  value === name && "bg-primary/10 text-primary",
                )}
              >
                <SlideIcon name={name} variant={variant} className="size-5" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
