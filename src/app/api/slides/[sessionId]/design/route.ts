import { NextResponse } from "next/server";
import { noStore, ownedLiveSession } from "@/lib/live/route-auth";
import { currentDesign } from "@/lib/domain/slide-design";

/** Versão desenhada atual (com o andamento da geração em segundo plano). Só o dono da sessão lê. */
export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const owned = await ownedLiveSession((await context.params).sessionId);
  if ("response" in owned) return owned.response;
  return NextResponse.json({ design: currentDesign(owned.session.slide_design, owned.session) }, { headers: noStore });
}
