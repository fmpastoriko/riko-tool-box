import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { checkRateLimit } from "@/lib/rateLimit";
import { internalError } from "@/lib/apiUtils";
import { pruneVisitorRows, UUID_RE } from "@/lib/visitorLimits";

interface ReviewItem {
  word: string;
  clue?: string;
}

const REVIEW_DELAY_DAYS = 7;

async function crosswordBelongsToUser(
  userId: string,
  crosswordId: number,
): Promise<boolean> {
  const rows = (await neonDb`
    SELECT 1 FROM tts_sessions
    WHERE user_id = ${userId} AND user_session_index = ${crosswordId}
    LIMIT 1
  `) as unknown[];
  return rows.length > 0;
}

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(req, 30);
  if (!limit.allowed)
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const body = await req.json();
  const { items, crosswordId } = body as {
    items: ReviewItem[];
    crosswordId: number;
  };

  if (!Number.isInteger(crosswordId) || crosswordId < 1) {
    return NextResponse.json(
      { error: "crosswordId required (integer >= 1)" },
      { status: 400 },
    );
  }
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "No items" }, { status: 400 });
  }

  const cleaned: { word: string; clue: string }[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    if (typeof it.word !== "string") continue;
    const word = it.word.toUpperCase().replace(/[^A-Z]/g, "");
    const clue =
      typeof it.clue === "string" ? it.clue.trim().slice(0, 200) : "";
    if (word.length < 3 || word.length > 20) continue;
    if (seen.has(word)) continue;
    seen.add(word);
    cleaned.push({ word, clue });
    if (cleaned.length >= 50) break;
  }
  if (cleaned.length === 0) {
    return NextResponse.json({ error: "No valid items" }, { status: 400 });
  }

  const { owner, hashedIp } = await getRequestContext(req);
  const userId = owner ? "owner" : hashedIp;

  try {
    const exists = await crosswordBelongsToUser(userId, crosswordId);
    if (!exists) {
      return NextResponse.json(
        { error: `Crossword #${crosswordId} not found for this user` },
        { status: 404 },
      );
    }
    for (const it of cleaned) {
      await neonDb`
        INSERT INTO tts_review_queue
          (user_id, word, clue, crossword_id, due_at)
        VALUES (
          ${userId},
          ${it.word},
          ${it.clue},
          ${crosswordId},
          NOW() + (${REVIEW_DELAY_DAYS} * INTERVAL '1 day')
        )
      `;
    }
    if (!owner) await pruneVisitorRows("tts_review_queue", hashedIp, 200, 1000);
    return NextResponse.json({ ok: true, added: cleaned.length });
  } catch (e) {
    console.error("[crosswords/review]", e);
    return internalError();
  }
}

export async function PATCH(req: NextRequest) {
  const limit = checkRateLimit(req, 30);
  if (!limit.allowed)
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const body = await req.json().catch(() => null);
  const { ids } = (body ?? {}) as { ids?: unknown };
  if (
    !Array.isArray(ids) ||
    ids.length < 1 ||
    ids.length > 50 ||
    !ids.every((id) => typeof id === "string" && UUID_RE.test(id))
  ) {
    return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
  }

  const { owner, hashedIp } = await getRequestContext(req);
  const userId = owner ? "owner" : hashedIp;

  try {
    await neonDb`
      UPDATE tts_review_queue
      SET completed = TRUE
      WHERE id = ANY(${ids}) AND user_id = ${userId}
    `;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[crosswords/review PATCH]", e);
    return internalError();
  }
}
