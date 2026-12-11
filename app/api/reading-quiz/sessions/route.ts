import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { internalError } from "@/lib/apiUtils";
import { LANGS, SOURCES } from "@/config/readingQuiz";
import {
  invalidField,
  invalidText,
  pruneVisitorRows,
} from "@/lib/visitorLimits";

export async function GET(req: NextRequest) {
  try {
    const { owner, ownIds } = await getRequestContext(req);
    const rows = await neonDb`
      SELECT id, source, lang, title, origin, url, passage_text, questions_json, created_at
      FROM reading_quiz_sessions
      WHERE user_id = ANY(${ownIds})
      ORDER BY created_at DESC
      LIMIT 100
    `;
    return NextResponse.json({ authenticated: owner, sessions: rows });
  } catch {
    return internalError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { source, lang, title, origin, url, passage_text, questions_json } =
      body;

    if (!title || !origin || !passage_text || !questions_json) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }
    if (
      !SOURCES.some((s) => s.value === source) ||
      !LANGS.some((l) => l.value === lang) ||
      (url != null &&
        (typeof url !== "string" || !url.startsWith("https://")))
    ) {
      return NextResponse.json({ error: "Invalid fields" }, { status: 400 });
    }

    const { owner, hashedIp } = await getRequestContext(req);
    if (!owner) {
      if (
        invalidText(title, 300) ||
        invalidText(origin, 300) ||
        invalidText(url, 2000) ||
        invalidText(passage_text, 50000) ||
        invalidText(questions_json, 50000)
      ) {
        return invalidField();
      }
    }
    const userId = owner ? "owner" : hashedIp;

    const [row] = await neonDb`
      INSERT INTO reading_quiz_sessions
        (source, lang, title, origin, url, passage_text, questions_json, hashed_ip, user_id)
      VALUES
        (${source}, ${lang}, ${title}, ${origin}, ${url ?? null}, ${passage_text}, ${questions_json}, ${hashedIp}, ${userId})
      RETURNING id, created_at
    `;

    if (!owner) {
      await pruneVisitorRows("reading_quiz_sessions", hashedIp, 10, 50);
    }

    return NextResponse.json({ id: row.id, created_at: row.created_at });
  } catch {
    return internalError();
  }
}
