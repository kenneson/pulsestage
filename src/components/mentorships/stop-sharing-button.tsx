"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { endMentorshipAction } from "@/features/mentorships/actions";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";

/** O mentorado encerra o vínculo: o palestrante deixa de ver os dados na hora. */
export function StopSharingButton({ id, speaker }: { id: string; speaker: string }) {
  const t = useTranslations("mentorship.progress");
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [pending, startTransition] = useTransition();
  return (
    <>
      {confirmDialog}
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        className="max-md:h-11"
        onClick={async () => {
          const ok = await confirm({
            title: t("stopConfirmTitle", { speaker }),
            description: t("stopConfirmDescription", { speaker }),
            confirmLabel: t("stop"),
            destructive: true,
          });
          if (!ok) return;
          startTransition(async () => {
            const result = await endMentorshipAction(id);
            if (!result.ok) {
              toast.error(result.error);
              return;
            }
            toast.success(t("stopped"));
            router.refresh();
          });
        }}
      >
        {t("stop")}
      </Button>
    </>
  );
}
