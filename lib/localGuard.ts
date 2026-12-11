import { NextRequest, NextResponse } from "next/server";

const IS_LOCAL = process.env.NEXT_PUBLIC_LOCAL === "true";

export function requireLocal(req: NextRequest): NextResponse | null {
  if (!IS_LOCAL) {
    return NextResponse.json(
      { error: "This endpoint is only available in local mode" },
      { status: 403 },
    );
  }
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json(
      { error: "Cross-site request blocked" },
      { status: 403 },
    );
  }
  const origin = req.headers.get("origin");
  if (origin) {
    let blocked = false;
    try {
      blocked = new URL(origin).host !== req.headers.get("host");
    } catch {
      blocked = true;
    }
    if (blocked) {
      return NextResponse.json(
        { error: "Cross-site request blocked" },
        { status: 403 },
      );
    }
  }
  return null;
}
