import { NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { ownerUserIds } from "@/lib/requestContext";

export const VISITOR_TABLES = [
  "comparisons",
  "context_sessions",
  "chat_sessions",
  "arithmetic_puzzle_sessions",
  "word_search_sessions",
  "reading_quiz_sessions",
  "tts_sessions",
  "tts_review_queue",
] as const;

export type VisitorTable = (typeof VISITOR_TABLES)[number];

export function invalidText(value: unknown, maxBytes: number): boolean {
  if (value == null) return false;
  if (typeof value !== "string") return true;
  return Buffer.byteLength(value, "utf8") > maxBytes;
}

export function invalidField(): NextResponse {
  return NextResponse.json(
    { error: "Field missing, wrong type or too large" },
    { status: 400 },
  );
}

export async function pruneVisitorRows(
  table: VisitorTable,
  hashedIp: string,
  perVisitor: number,
  total: number,
): Promise<void> {
  await neonDb(
    `DELETE FROM ${table} WHERE user_id = $1 AND id NOT IN (SELECT id FROM ${table} WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2)`,
    [hashedIp, perVisitor],
  );
  await neonDb(
    `DELETE FROM ${table} WHERE (user_id IS NULL OR user_id <> ALL($1)) AND id NOT IN (SELECT id FROM ${table} WHERE (user_id IS NULL OR user_id <> ALL($1)) ORDER BY created_at DESC LIMIT $2)`,
    [ownerUserIds(), total],
  );
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
