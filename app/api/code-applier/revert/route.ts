import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireLocal } from "@/lib/localGuard";
import { validateFileWrite } from "@/lib/validateFileWrite";
import { prettifiedResponse, internalError } from "@/lib/apiUtils";
import { runPrettier } from "@/lib/prettierFile";
import { repoBackupDir } from "@/lib/backupUtils";

export async function POST(req: NextRequest) {
  const guard = requireLocal(req);
  if (guard) return guard;

  try {
    const { repoPath, filePath, backupPath } = (await req.json()) as {
      repoPath: string;
      filePath: string;
      backupPath: string;
    };

    if (!repoPath || !filePath || !backupPath) {
      return NextResponse.json(
        { error: "repoPath, filePath, and backupPath are required" },
        { status: 400 },
      );
    }

    const resolvedBackup = path.resolve(backupPath);
    const backupRoot = path.resolve(repoBackupDir(repoPath));
    if (
      !resolvedBackup.startsWith(backupRoot + path.sep) ||
      path.relative(backupRoot, path.dirname(resolvedBackup)) !==
        path.normalize(filePath)
    ) {
      return NextResponse.json(
        { error: "Backup does not belong to this repo file" },
        { status: 400 },
      );
    }

    const validated = validateFileWrite(repoPath, filePath);
    if ("error" in validated) return validated.error;
    const { abs } = validated;

    if (!fs.existsSync(resolvedBackup)) {
      return NextResponse.json(
        { error: "Backup file not found" },
        { status: 404 },
      );
    }

    fs.copyFileSync(resolvedBackup, abs);
    const prettified = runPrettier(abs, repoPath);
    return prettifiedResponse(prettified);
  } catch {
    return internalError();
  }
}
