import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { encryptIfOwner } from "@/lib/encrypt";
import { internalError } from "@/lib/apiUtils";
import {
  invalidField,
  invalidText,
  UUID_RE,
} from "@/lib/visitorLimits";

const VALID_ROLES = new Set(["user", "assistant", "system"]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { role, content } = await req.json();
    const { owner, hashedIp, ownerUserId, ownIds } =
      await getRequestContext(req);
    if (!UUID_RE.test(id))
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    const [session] = await neonDb`SELECT user_id FROM chat_sessions WHERE id = ${id}`;
    if (!session)
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!session.user_id || !ownIds.includes(session.user_id))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (typeof content !== "string") return invalidField();
    if (!owner && invalidText(content, 64000)) return invalidField();
    if (!role || !content)
      return NextResponse.json(
        { error: "role and content required" },
        { status: 400 },
      );
    if (!VALID_ROLES.has(role))
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    const [{ count }] =
      await neonDb`SELECT COUNT(*)::int AS count FROM chat_messages WHERE session_id = ${id}`;
    if (count >= 100)
      return NextResponse.json(
        { error: "Message limit reached (100)" },
        { status: 429 },
      );
    const userId = owner ? ownerUserId : hashedIp;
    const [message] = await neonDb`
      INSERT INTO chat_messages (session_id, role, content, user_id)
      VALUES (${id}, ${role}, ${encryptIfOwner(content, owner)}, ${userId})
      RETURNING id, role, created_at
    `;
    return NextResponse.json({ message: { ...message, content } });
  } catch {
    return internalError();
  }
}
