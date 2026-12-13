import type { Metadata } from "next";
import { cache } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { SessionIntl } from "@/i18n/session-intl";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLiveState, getPublicInteractions, getPublicSession, getSessionDeck, getSessionResults } from "@/lib/data/public";
import { getSlideUrls } from "@/lib/data/slides";
import { getSessionPace } from "@/lib/data/display";
import { buildDeck } from "@/lib/domain/deck";
import { deckDesign } from "@/lib/domain/slide-design";
import { getSessionBrand } from "@/lib/brand/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { toResultsMap } from "@/lib/domain/results";
import { liveStateSchema } from "@/lib/realtime/schemas";
import { feedbackUrl, joinUrl } from "@/lib/env";
import { isUuid } from "@/lib/action-result";
import { DisplayView } from "@/components/display/display-view";

// Uma leitura da sessão por requisição, compartilhada entre os metadados e a página.
const loadSession = cache((id: string) => getPublicSession(createAdminClient(), id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const session = isUuid(id) ? await loadSession(id) : null;
  // Título no idioma da sessão (o do telão); sem sessão, o da requisição.
  const t = await getTranslations({ locale: session?.locale ?? (await getLocale()), namespace: "display" });
  return { title: t("meta.title"), robots: { index: false } };
}

// Tela pública do projetor: o id (UUID) funciona como link não-adivinhável.
export default async function DisplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const admin = createAdminClient();
  const session = await loadSession(id);
  if (!session) notFound();

  const [interactions, live, results, deckSession, user, pace] = await Promise.all([
    getPublicInteractions(admin, id),
    getLiveState(admin, id),
    getSessionResults(admin, id),
    getSessionDeck(admin, id),
    getCurrentUser(),
    getSessionPace(admin, id),
  ]);
  const [slideUrls, brand] = await Promise.all([deckSession ? getSlideUrls(admin, deckSession) : [], getSessionBrand(id)]);
  const design = deckSession ? deckDesign(deckSession.slide_design, deckSession, brand?.color ?? null) : null;
  const initialLive = liveStateSchema.safeParse(live);

  return (
    <SessionIntl locale={session.locale}>
      <DisplayView
        session={{ id, title: session.title, joinCode: session.joinCode }}
        interactions={interactions}
        initialLive={initialLive.success ? initialLive.data : null}
        initialResults={toResultsMap(results)}
        joinUrl={joinUrl(session.joinCode)}
        feedbackUrl={feedbackUrl(id)}
        deck={buildDeck(slideUrls.length, interactions)}
        slideUrls={slideUrls}
        design={design}
        canControl={Boolean(user && deckSession && user.id === deckSession.speaker_id)}
        pace={pace}
      />
    </SessionIntl>
  );
}
