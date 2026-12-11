import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { encryptIfOwner, safeDecrypt } from "@/lib/encrypt";
import { internalError } from "@/lib/apiUtils";
import {
  invalidField,
  invalidText,
  pruneVisitorRows,
} from "@/lib/visitorLimits";

const MAX_OWNER_OUTPUT_BYTES = 5000000;
const MAX_VISITOR_OUTPUT_BYTES = 500000;

export async function GET(req: NextRequest) {
  try {
    const { owner, ownIds } = await getRequestContext(req);
    const rows = await neonDb`
      SELECT s.id, s.prompt_label, s.prompt_body, s.additional_prompt, s.files_selected, s.created_at, o.text_output
      FROM context_sessions s
      LEFT JOIN context_outputs o ON o.session_id = s.id
      WHERE s.user_id = ANY(${ownIds})
      ORDER BY s.created_at DESC
      LIMIT 100
    `;
    const sessions = rows.map((row) => ({
      id: row.id,
      prompt_label: row.prompt_label,
      prompt_body: owner
        ? safeDecrypt(row.prompt_body as string)
        : (row.prompt_body as string),
      additional_prompt: row.additional_prompt
        ? owner
          ? safeDecrypt(row.additional_prompt as string)
          : (row.additional_prompt as string)
        : null,
      text_output: owner
        ? safeDecrypt(row.text_output as string)
        : (row.text_output as string | null),
      files_selected: row.files_selected,
      created_at: row.created_at,
    }));
    return NextResponse.json({ authenticated: owner, sessions });
  } catch {
    return internalError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const { owner, hashedIp, ownerUserId } = await getRequestContext(req);
    const {
      prompt_label,
      prompt_body,
      additional_prompt,
      files_selected,
      text_output,
      llm_suggestion,
    } = await req.json();
    if (!prompt_label || !prompt_body || !Array.isArray(files_selected)) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }
    if (!owner) {
      if (
        invalidText(prompt_label, 200) ||
        invalidText(prompt_body, 20000) ||
        invalidText(additional_prompt, 20000) ||
        invalidText(text_output, 500000) ||
        files_selected.length > 2000 ||
        !files_selected.every((file: unknown) => typeof file === "string")
      ) {
        return invalidField();
      }
    }
    const maxOutputBytes = owner
      ? MAX_OWNER_OUTPUT_BYTES
      : MAX_VISITOR_OUTPUT_BYTES;
    if (
      text_output &&
      Buffer.byteLength(text_output, "utf8") > maxOutputBytes
    ) {
      return NextResponse.json(
        { error: `text_output exceeds ${owner ? "5 MB" : "500 KB"} limit` },
        { status: 413 },
      );
    }
    const userId = owner ? ownerUserId : hashedIp;
    const [session] = await neonDb`
      INSERT INTO context_sessions (prompt_label, prompt_body, additional_prompt, files_selected, llm_suggestion, user_id, hashed_ip)
      VALUES (${prompt_label}, ${encryptIfOwner(prompt_body, owner)}, ${encryptIfOwner(additional_prompt ?? null, owner)},
              ${JSON.stringify(files_selected)}, ${encryptIfOwner(llm_suggestion ?? null, owner)}, ${userId}, ${hashedIp})
      RETURNING id
    `;
    if (text_output) {
      await neonDb`INSERT INTO context_outputs (session_id, text_output, user_id) VALUES (${session.id}, ${encryptIfOwner(text_output, owner)}, ${userId})`;
      await neonDb`DELETE FROM context_outputs WHERE session_id NOT IN (SELECT id FROM context_sessions ORDER BY created_at DESC LIMIT 100)`;
    }
    if (!owner) {
      await pruneVisitorRows("context_sessions", hashedIp, 10, 50);
    }
    return NextResponse.json({ id: session.id });
  } catch {
    return internalError();
  }
}
