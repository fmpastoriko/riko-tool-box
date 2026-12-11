import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireLocal } from "@/lib/localGuard";
import { validateFileWrite } from "@/lib/validateFileWrite";
import { prettifiedResponse, internalError } from "@/lib/apiUtils";
import { runPrettier } from "@/lib/prettierFile";
import { createBackup } from "@/lib/backupUtils";
import { applyEdit } from "@/lib/applyEdit";

export async function POST(req: NextRequest) {
  const guard = requireLocal(req);
  if (guard) return guard;

  try {
    const { repoPath, filePath, from, to } = (await req.json()) as {
      repoPath: string;
      filePath: string;
      from: string;
      to: string;
    };

    if (!repoPath || !filePath || from === undefined || to === undefined) {
      return NextResponse.json(
        { error: "repoPath, filePath, from, and to are required" },
        { status: 400 },
      );
    }

    const validated = validateFileWrite(repoPath, filePath);
    if ("error" in validated) return validated.error;
    const { abs } = validated;

    if (!fs.existsSync(abs)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const original = fs.readFileSync(abs, "utf-8");
    const result = applyEdit(original, from, to);

    if (!result.ok) {
      if (result.reason === "ambiguous") {
        return NextResponse.json(
          { error: `From snippet matches ${result.count} places; make it longer.` },
          { status: 422 },
        );
      }
      return NextResponse.json(
        { error: "From snippet not found in file" },
        { status: 422 },
      );
    }

    createBackup(abs, repoPath, filePath, "cb");

    fs.writeFileSync(abs, result.text, "utf-8");
    const prettified = runPrettier(abs, repoPath);
    return prettifiedResponse(prettified);
  } catch {
    return internalError();
  }
}
