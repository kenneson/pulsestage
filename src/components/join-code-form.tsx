import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Formulário GET simples: funciona sem JavaScript. `tone="sign"`: sobre a placa verde da landing
 * (campo e botão brancos, texto verde de placa).
 */
export function JoinCodeForm({ defaultValue = "", tone = "default" }: { defaultValue?: string; tone?: "default" | "sign" }) {
  const sign = tone === "sign";
  const t = useTranslations("participant.codeForm");
  return (
    <form action="/join" method="get" className="flex w-full gap-2">
      <Input
        name="code"
        defaultValue={defaultValue}
        placeholder={t("placeholder")}
        aria-label={t("label")}
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={10}
        required
        className={cn(
          "h-12 text-center text-lg font-semibold uppercase tracking-widest max-md:h-12",
          sign && "border-0 bg-white text-[#121714] placeholder:text-[#5c6560] focus-visible:ring-white/60",
        )}
      />
      <Button
        type="submit"
        size="lg"
        className={cn("h-12", sign && "bg-white font-display text-base font-extrabold text-placa hover:bg-white/90 dark:inset-ring-0")}
      >
        {t("submit")}
      </Button>
    </form>
  );
}
