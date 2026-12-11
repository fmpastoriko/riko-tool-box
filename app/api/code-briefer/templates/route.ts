import { NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { internalError } from "@/lib/apiUtils";

export async function GET() {
  try {
    const rows = await neonDb`
      SELECT id, label, body, type, used_count, sort_order, created_at
      FROM prompt_templates ORDER BY used_count DESC, sort_order ASC
    `;
    return NextResponse.json({ templates: rows });
  } catch {
    return internalError();
  }
}
