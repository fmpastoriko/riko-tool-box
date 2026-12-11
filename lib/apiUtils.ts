import { NextResponse } from "next/server";

export function internalError() {
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export function prettifiedResponse(prettified: boolean) {
  return NextResponse.json({ ok: true, prettified });
}
