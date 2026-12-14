"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  deleteMentorshipAction,
  endMentorshipAction,
  renewInviteAction,
} from "@/features/mentorships/actions";
import type { MentorshipStatus } from "@/lib/domain/mentorship";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { BarChartIcon, MoreIcon, RefreshIcon, TrashIcon, XIcon } from "@/components/icons";

/** "⋯" de cada mentorado: ver evolução, novo link, encerrar, excluir. */
export function MenteeRowActions({ id, name, status }: { id: string; name: string; status: MentorshipStatus }) {
  const t = useTranslations("mentorship.speaker");
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      router.refresh();
    });
  }

  const items: MenuItem[] = [];
  if (status === "active") {
    items.push({ label: t("viewProgress"), icon: <BarChartIcon />, onSelect: () => router.push(`/dashboard/mentorados/${id}`) });
  }
  if (status === "invited") {
    items.push({
      label: t("renew"),
      icon: <RefreshIcon />,
      disabled: pending,
      onSelect: async () => {
        if (await confirm({ title: t("renewConfirmTitle"), description: t("renewConfirmDescription"), confirmLabel: t("renew") })) {
          run(() => renewInviteAction(id), t("renewed"));
        }
      },
    });
  }
  if (status !== "ended") {
    items.push({
      label: t("end"),
      icon: <XIcon />,
      disabled: pending,
      onSelect: async () => {
        const ok = await confirm({
          title: t("endConfirmTitle", { name }),
          description: t("endConfirmDescription"),
          confirmLabel: t("end"),
          destructive: true,
        });
        if (ok) run(() => endMentorshipAction(id), t("ended"));
      },
    });
  }
  items.push({
    label: t("delete"),
    icon: <TrashIcon />,
    destructive: true,
    disabled: pending,
    onSelect: async () => {
      const ok = await confirm({
        title: t("deleteConfirmTitle", { name }),
        description: t("deleteConfirmDescription"),
        confirmLabel: t("delete"),
        destructive: true,
      });
      if (ok) run(() => deleteMentorshipAction(id), t("deleted"));
    },
  });

  return (
    <>
      {confirmDialog}
      <Menu label={t("menu", { name })} trigger={<MoreIcon />} items={items} triggerClassName="h-9 px-2 text-muted-foreground max-md:h-11" />
    </>
  );
}
