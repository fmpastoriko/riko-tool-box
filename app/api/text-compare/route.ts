import { NextRequest, NextResponse } from "next/server";
import { neonDb } from "@/lib/db";
import { getRequestContext } from "@/lib/requestContext";
import { encryptIfOwner, safeDecrypt } from "@/lib/encrypt";
import { internalError } from "@/lib/apiUtils";
import {
  invalidField,
  invalidText,
  pruneVisitorRows,
  UUID_RE,
} from "@/lib/visitorLimits";

export async function GET(req: NextRequest) {
  try {
    const { owner, ownIds } = await getRequestContext(req);
    const rows = await neonDb`
      SELECT id, text_a, text_b, created_at
      FROM comparisons
      WHERE user_id = ANY(${ownIds})
      ORDER BY created_at DESC
      LIMIT 100
    `;
    const comparisons = owner
      ? rows.map((row) => ({
          id: row.id,
          text_a: safeDecrypt(row.text_a as string) as string,
          text_b: safeDecrypt(row.text_b as string) as string,
          created_at: row.created_at,
        }))
      : rows;
    return NextResponse.json({ authenticated: owner, comparisons });
  } catch {
    return internalError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const { owner, hashedIp, ownerUserId } = await getRequestContext(req);
    const userId = owner ? ownerUserId : hashedIp;
    const { text_a, text_b, id } = await req.json();
    if (!text_a || !text_b) {
      return NextResponse.json(
        { error: "text_a and text_b required" },
        { status: 400 },
      );
    }
    if (!owner) {
      if (invalidText(text_a, 100000) || invalidText(text_b, 100000)) {
        return invalidField();
      }
    }
    if (typeof id === "string" && UUID_RE.test(id)) {
      const [updated] = await neonDb`
        UPDATE comparisons
        SET text_a = ${encryptIfOwner(text_a, owner)},
            text_b = ${encryptIfOwner(text_b, owner)}
        WHERE id = ${id} AND user_id = ${userId}
        RETURNING id
      `;
      if (updated) return NextResponse.json({ id: updated.id });
    }
    const [comparison] = await neonDb`
      INSERT INTO comparisons (text_a, text_b, user_id, hashed_ip)
      VALUES (${encryptIfOwner(text_a, owner)}, ${encryptIfOwner(text_b, owner)}, ${userId}, ${hashedIp})
      RETURNING id
    `;
    if (!owner) {
      await pruneVisitorRows("comparisons", hashedIp, 10, 50);
    }
    return NextResponse.json({ id: comparison.id });
  } catch {
    return internalError();
  }
}
