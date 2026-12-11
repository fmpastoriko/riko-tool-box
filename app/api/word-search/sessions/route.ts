import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { internalError } from "@/lib/apiUtils";
import {
  invalidField,
  invalidText,
  pruneVisitorRows,
} from "@/lib/visitorLimits";

export async function GET(req: NextRequest) {
  try {
    const { owner, ownIds } = await getRequestContext(req);
    const rows = await neonDb`
      SELECT id, topic, options_json, puzzles_json, created_at
      FROM word_search_sessions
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
    const { topic, options_json, puzzles_json } = body;

    if (!topic || !options_json || !puzzles_json) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const { owner, hashedIp } = await getRequestContext(req);
    if (!owner) {
      if (
        invalidText(topic, 100) ||
        invalidText(options_json, 2000) ||
        invalidText(puzzles_json, 1000000)
      ) {
        return invalidField();
      }
    }
    const userId = owner ? "owner" : hashedIp;

    const [row] = await neonDb`
      INSERT INTO word_search_sessions (topic, options_json, puzzles_json, hashed_ip, user_id)
      VALUES (${topic}, ${options_json}, ${puzzles_json}, ${hashedIp}, ${userId})
      RETURNING id, created_at
    `;

    if (!owner) {
      await pruneVisitorRows("word_search_sessions", hashedIp, 10, 50);
    }

    return NextResponse.json({ id: row.id, created_at: row.created_at });
  } catch {
    return internalError();
  }
}
