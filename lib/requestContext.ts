import { NextRequest } from "next/server";
import { getServerRole, isOwnerRole } from "@/lib/session";
import { sha256 } from "@/lib/auth";
import { getIp } from "@/lib/ip";

export function ownerUserIds(): string[] {
  return [process.env.OWNER_EMAIL, "owner"].filter(
    (value): value is string => Boolean(value),
  );
}

export async function getRequestContext(req: NextRequest) {
  const role = await getServerRole();
  const owner = isOwnerRole(role);
  const hashedIp = sha256(getIp(req));
  const ownerUserId = process.env.OWNER_EMAIL ?? null;
  const ownIds = owner ? ownerUserIds() : [hashedIp];
  return { role, owner, hashedIp, ownerUserId, ownIds };
}
