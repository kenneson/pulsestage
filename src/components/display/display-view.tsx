"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useTranslations } from "next-intl";
import { acceptsResponses, type PublicInteraction } from "@/lib/domain/interactions";
import { canRevealAnswer } from "@/lib/domain/answer-reveal";
import { EMPTY_SNAPSHOT, type ResultsMap } from "@/lib/domain/results";
import { toSessionStatus } from "@/lib/domain/session";
import type { LiveState } from "@/lib/realtime/schemas";
import { useLiveState } from "@/lib/realtime/use-live-state";
import { useInteractionResults } from "@/lib/realtime/use-interaction-results";
import { usePresence } from "@/lib/realtime/use-presence";
import { cn } from "@/lib/utils";
import { SlideFace } from "@/components/slides/slide-face";
import type { DeckDesign } from "@/lib/domain/slide-design";
import { ResultsView } from "@/components/results/results-view";
import type { DeckItem } from "@/lib/domain/deck";
import { QuizLeaderboard } from "./quiz-leaderboard";
import { RaffleStage } from "./raffle-stage";
import { AudienceQuestionsStage } from "./audience-questions-stage";
import { ReactionStream } from "./reaction-stream";
import { JoinLobby } from "./join-lobby";
import { DisplayTimer } from "./display-timer";
import { useRevealedAnswer, useSegmentResults } from "./use-display-data";
import { ContentSlide } from "@/components/results/content-slide";
import { BrandMark } from "@/components/brand/brand-mark";
import { screenContent } from "@/lib/domain/screen";
import { useAudioUnlock } from "@/lib/raffle/use-audio-unlock";
import { lastActivatedOf, useDeckControls } from "@/components/live/use-deck-controls";
import { SCREEN, SPRING, STAGGER_S } from "@/components/motion/presets";

const joinHost = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/join\/.*/, "");

function JoinPanel({ code, joinUrl, size = 260 }: { code: string; joinUrl: string; size?: number }) {
  const t = useTranslations("display.join");
  return (
    <div className="flex flex-col items-center gap-6 [@media(max-height:800px)]:gap-4">
      <m.div
        className="rounded-3xl bg-white p-5"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING.soft}
      >
        <QRCodeSVG value={joinUrl} size={size} marginSize={0} />
      </m.div>
      <p className="text-2xl text-muted-foreground max-md:text-center max-md:text-lg">
        {t.rich("prompt", {
          host: joinHost(joinUrl),
          b: (chunks) => <span className="font-semibold text-foreground">{chunks}</span>,
        })}
      </p>
      {/* O código numa placa verde de orientação, lido do fundo da sala; entra letra a letra para chamar o olhar. */}
      <div className="placa-plate rounded-[22px] bg-placa p-[7px] text-placa-foreground max-md:rounded-[16px] max-md:p-[5px]">
        <div className="placa-plate-inner rounded-[16px] border-[4px] border-placa-foreground px-10 pb-2 pt-4 max-md:rounded-[12px] max-md:border-[3px] max-md:px-5">
      <p className="font-display text-8xl font-extrabold tracking-[0.16em] max-md:text-5xl md:[@media(max-height:800px)]:text-7xl" aria-label={code}>
        {Array.from(code).map((char, index) => (
          <m.span
            key={`${index}-${char}`}
            aria-hidden
            className="inline-block"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING.snappy, delay: 0.15 + index * STAGGER_S }}
          >
            {char}
          </m.span>
        ))}
      </p>
        </div>
      </div>
    </div>
  );
}

/** Altura de referência do telão (projetor 1280×720): abaixo dela, o telão inteiro encolhe para caber. */
const DESIGN_HEIGHT = 720;
/** Só encolhe em janelas baixas e largas (quadro do PowerPoint, 960×540); tela cheia e celular ficam como estão. */
const FIT_BELOW_HEIGHT = 680;

/**
 * Escala do telão num quadro baixo (suplemento do PowerPoint): desenha como 1280×720 e encolhe com `zoom`,
 * para nada cortar embaixo (QR, código, rodapé). Em tela cheia (≥ 680 px de altura), 1.
 */
function useFitZoom(): number {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const measure = () => {
      const { innerHeight: h, innerWidth: w } = window;
      setZoom(h < FIT_BELOW_HEIGHT && w >= 768 ? Math.max(0.4, h / DESIGN_HEIGHT) : 1);
    };
    const first = window.setTimeout(measure, 0);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("resize", measure);
    };
  }, []);
  return zoom;
}

export function DisplayView({
  session,
  interactions,
  initialLive,
  initialResults,
  joinUrl,
  feedbackUrl,
  deck,
  slideUrls,
  design = null,
  canControl,
  pace = "live",
}: {
  session: { id: string; title: string; joinCode: string };
  interactions: PublicInteraction[];
  initialLive: LiveState | null;
  initialResults: ResultsMap;
  joinUrl: string;
  feedbackUrl: string;
  deck: DeckItem[];
  slideUrls: string[];
  /** versão desenhada dos slides (null = imagens) */
  design?: DeckDesign | null;
  /** o dono da sessão, logado neste navegador, pode avançar pelo teclado ou passador aqui mesmo */
  canControl: boolean;
  /** 'self' = ritmo próprio: cada pessoa segue no celular, o telão fica no QR Code de entrada */
  pace?: "live" | "self";
}) {
  const t = useTranslations("display");
  // Um projetor por sessão: a releitura periódica cobre eventos do realtime que se percam.
  const { state } = useLiveState(session.id, initialLive, undefined, 10_000);
  const results = useInteractionResults(session.id, initialResults);
  const online = usePresence(session.id, "observer");
  const soundOn = useAudioUnlock();
  const zoom = useFitZoom();
  const status = toSessionStatus(state?.status ?? "draft");
  const byId = new Map(interactions.map((i) => [i.id, i]));
  const rawScreen = screenContent(state, status, { slideCount: slideUrls.length, knowsInteraction: (id) => byId.has(id) });
  // Ritmo próprio: ninguém conduz, então pergunta e slide não vão ao telão (fica o QR para entrar).
  const screen = pace === "self" && (rawScreen.kind === "interaction" || rawScreen.kind === "slide") ? { kind: "join" as const } : rawScreen;
  const active = screen.kind === "interaction" ? (byId.get(screen.id) ?? null) : null;
  const publicSnapshot = active ? (results[active.id] ?? EMPTY_SNAPSHOT) : EMPTY_SNAPSHOT;
  // "Comparar grupos": com o filtro ligado, os resultados vêm do servidor só com o grupo escolhido.
  const segment = useSegmentResults(
    session.id,
    active && acceptsResponses(active.type) ? active.id : null,
    state?.segment_option_id ?? null,
    publicSnapshot.total,
  );
  const snapshot = segment?.snapshot ?? publicSnapshot;
  const answer = useRevealedAnswer(
    session.id,
    active && canRevealAnswer(active.type) ? active.id : null,
    Boolean(state?.answer_revealed),
  );
  const resultsHidden = Boolean(active?.settings.hideResults && !state?.results_revealed);
  const router = useRouter();
  const missingId = state?.active_interaction_id && !byId.has(state.active_interaction_id) ? state.active_interaction_id : null;

  const [lastActivated] = useState(() => lastActivatedOf(interactions));
  useDeckControls({ sessionId: session.id, deck, live: state, lastActivated, enabled: canControl && status === "live" });

  const slideIndex = screen.kind === "slide" ? screen.index : null;
  const slideUrl = slideIndex !== null ? slideUrls[slideIndex] : undefined;

  // Pré-carrega os próximos slides para a troca ser instantânea no telão.
  const current = state?.current_slide ?? -1;
  useEffect(() => {
    for (const url of slideUrls.slice(current + 1, current + 3)) {
      const img = new Image();
      img.src = url;
    }
  }, [current, slideUrls]);

  // Interação criada depois que a tela abriu: recarrega os dados do servidor.
  useEffect(() => {
    if (missingId) router.refresh();
  }, [missingId, router]);

  let body: React.ReactNode;
  if (screen.kind === "raffle") {
    // O sorteio vale também depois de encerrar (modo "quem responder a pesquisa").
    body = (
      <RaffleStage
        sessionId={session.id}
        version={state?.raffle_at ?? null}
        drawnAt={state?.raffle_drawn_at ?? null}
        feedbackUrl={feedbackUrl}
        soundOn={soundOn}
      />
    );
  } else if (screen.kind === "ended") {
    body = (
      <div className="flex flex-col items-center gap-8 text-center">
        <h1 className="text-6xl font-semibold max-md:text-4xl">{t("completed.title")}</h1>
        <p className="text-3xl text-muted-foreground max-md:text-xl">{t("completed.subtitle")}</p>
        <div className="rounded-3xl bg-white p-5">
          <QRCodeSVG value={feedbackUrl} size={280} marginSize={0} />
        </div>
      </div>
    );
  } else if (screen.kind === "paused") {
    body = (
      <div className="flex flex-col items-center gap-6 text-center">
        <h1 className="text-6xl font-semibold max-md:text-4xl">{t("paused.title")}</h1>
        <p className="text-3xl text-muted-foreground max-md:text-xl">{t("paused.subtitle")}</p>
      </div>
    );
  } else if (screen.kind === "leaderboard") {
    body = (
      <QuizLeaderboard sessionId={session.id} version={state?.leaderboard_at ?? null} mode={state?.leaderboard_mode ?? "people"} />
    );
  } else if (screen.kind === "questions") {
    body = <AudienceQuestionsStage sessionId={session.id} version={state?.questions_at ?? null} joinHost={joinHost(joinUrl)} />;
  } else if (active && active.type === "content") {
    body = (
      <div className="flex w-full min-w-0 max-w-7xl flex-col">
        <ContentSlide interaction={active} variant="display" showTitle />
      </div>
    );
  } else if (active) {
    const timer = active.settings.timerSeconds;
    body = (
      <div className="flex w-full min-w-0 max-w-6xl flex-col gap-10 max-md:gap-6 [@media(max-height:800px)]:gap-6">
        <div className="flex items-center justify-center gap-8 max-md:flex-col-reverse max-md:gap-4">
          <h1 className="min-w-0 text-center text-5xl font-semibold leading-tight text-balance break-words max-md:text-3xl md:text-6xl md:[@media(max-height:800px)]:text-5xl">
            {active.title}
          </h1>
          {timer ? (
            <DisplayTimer
              key={active.id}
              activatedAt={state?.active_interaction_activated_at ?? active.activatedAt}
              seconds={timer}
            />
          ) : null}
        </div>
        {segment ? (
          <p className="-mt-4 self-center rounded-full max-md:-mt-2 [@media(max-height:800px)]:-mt-3 border border-primary/40 bg-primary/15 px-5 py-1.5 text-2xl font-semibold text-primary max-md:text-base">
            {t("segment", { group: segment.group })}
          </p>
        ) : null}
        {/* Ao revelar, os resultados entram (as barras crescem do zero). */}
        <m.div key={resultsHidden ? "hidden" : "shown"} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.soft}>
          <ResultsView
            interaction={active}
            snapshot={snapshot}
            variant="display"
            animated
            hidden={resultsHidden}
            revealed={Boolean(state?.answer_revealed)}
            answer={answer}
            hideOpenText={active.type === "open_text" && !active.settings.showOnDisplay}
          />
        </m.div>
      </div>
    );
  } else if (slideUrl) {
    body = (
      <SlideFace
        index={slideIndex ?? 0}
        url={slideUrl}
        design={design}
        alt={t("slideAlt", { slide: (slideIndex ?? 0) + 1 })}
        animated
        fit
        className="rounded-xl"
        imageClassName="max-h-full max-w-full object-contain"
      />
    );
  } else {
    // QR Code de entrada com a sala de espera: quem entra aparece com avatar e nome.
    body = (
      <JoinLobby
        sessionId={session.id}
        title={session.title}
        participantCount={state?.participant_count ?? 0}
        panel={<JoinPanel code={session.joinCode} joinUrl={joinUrl} />}
      />
    );
  }

  return (
    // O telão é para o projetor; aberto num celular, só não pode vazar para os lados nem estourar o texto.
    <div
      className={cn("dark flex flex-col bg-background text-foreground max-md:overflow-x-clip", slideUrl ? "h-dvh" : "min-h-dvh")}
      // Quadro baixo (PowerPoint): desenha em 720 px de altura e encolhe; `zoom` também escala os px da altura.
      style={zoom < 1 ? { zoom, [slideUrl ? "height" : "minHeight"]: `${DESIGN_HEIGHT}px` } : undefined}
    >
      <main className={cn("flex min-h-0 flex-1 items-center justify-center", slideUrl ? "p-4" : "px-10 py-12 max-md:px-4 max-md:py-8")}>
        {/* Troca de tela (QR, pergunta, ranking, slides…) com transição; de um slide para outro, troca direta. */}
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={screen.kind === "interaction" ? `interaction:${screen.id}` : screen.kind}
            {...SCREEN}
            className={cn("flex w-full items-center justify-center", slideUrl && "h-full min-h-0")}
          >
            {body}
          </m.div>
        </AnimatePresence>
      </main>
      <ReactionStream sessionId={session.id} active={status === "live"} />
      <footer
        className={cn(
          "flex items-center justify-between px-10 text-muted-foreground max-md:flex-wrap max-md:gap-x-4 max-md:gap-y-1 max-md:px-4 max-md:text-sm",
          slideUrl ? "pb-3 text-lg" : "pb-6 text-xl",
        )}
      >
        <span>
          {/* Na tela de entrada a sala de espera já conta quem entrou (e, em rascunho, o contador do realtime
              não chega ao telão): o rodapé fica só com quem está conectado. */}
          {[
            slideUrl
              ? t("footer.joinAt", { host: joinHost(joinUrl) })
              : active && acceptsResponses(active.type)
                ? t("footer.responses", { count: snapshot.total })
                : screen.kind === "join"
                  ? null
                  : t("footer.participants", { count: state?.participant_count ?? 0 }),
            online > 0 && !slideUrl ? t("footer.connected", { count: online }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="flex items-center gap-5 max-md:gap-3">
          {/* Logo do palestrante (sessão com "Usar minha marca"); sem marca, nada. */}
          <BrandMark size="md" />
          <span>
            {t.rich("footer.code", {
              code: session.joinCode,
              b: (chunks) => <span className="font-display font-bold text-foreground">{chunks}</span>,
            })}
          </span>
        </span>
      </footer>
    </div>
  );
}
