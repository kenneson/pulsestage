import { ImageResponse } from "next/og";
import { getLocale, getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicProfile } from "@/lib/data/speaker-profile";
import { SLUG_RE } from "@/lib/domain/speaker-profile";
import { formatScore } from "@/lib/format";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// O Next exige `alt` estático (generateImageMetadata mudaria a URL da imagem): só o nome da marca, que vale
// nos três idiomas. O nome do palestrante já está no título da página.
export const alt = "PulseStage";

// Cores fixas da identidade (azul-marinho, azul acadêmico e amarelo marca-texto).
const PAINEL = "#141414";
const SINAL = "#f7d22a";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = SLUG_RE.test(slug) ? await getPublicProfile(createAdminClient(), slug) : null;
  const [t, locale] = await Promise.all([getTranslations("profile.og"), getLocale()]);
  const name = profile?.name ?? t("fallbackName");
  const stats = profile?.stats;
  const facts = stats
    ? [
        stats.verifiedSessions > 0 ? t("sessions", { count: stats.verifiedSessions }) : null,
        stats.peopleReached > 0 ? t("people", { count: stats.peopleReached }) : null,
        stats.rating !== null ? t("rating", { rating: formatScore(stats.rating, locale) }) : null,
      ].filter((f): f is string => f !== null)
    : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: PAINEL,
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: SINAL, display: "flex" }} />
          PulseStage
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{name}</div>
          {profile?.headline ? <div style={{ fontSize: 34, color: "#9e9e9e", lineHeight: 1.3 }}>{profile.headline}</div> : null}
          {profile && profile.topics.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {profile.topics.slice(0, 4).map((topic) => (
                <div key={topic} style={{ background: SINAL, color: PAINEL, borderRadius: 999, padding: "6px 20px", fontSize: 26, fontWeight: 600 }}>
                  {topic}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, color: SINAL, fontWeight: 600 }}>
          {facts.length > 0 ? t("verified", { facts: facts.join(" · ") }) : t("profile")}
        </div>
      </div>
    ),
    size,
  );
}
