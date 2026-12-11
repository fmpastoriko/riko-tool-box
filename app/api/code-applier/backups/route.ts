import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireLocal } from "@/lib/localGuard";
import { isRepoAllowed } from "@/lib/repos";
import { internalError } from "@/lib/apiUtils";
import {
  repoBackupDir,
  MAX_BACKUPS_PER_FILE,
  BackupSource,
  BackupEntry,
} from "@/lib/backupUtils";

function walkBackups(dir: string, baseDir: string): BackupEntry[] {
  const results: BackupEntry[] = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkBackups(fullPath, baseDir));
    } else {
      const match = entry.name.match(/^(\d+)_(ca|cb)$/);
      if (!match) continue;
      const timestamp = parseInt(match[1], 10);
      const source = match[2] as BackupSource;
      const filePath = path.relative(baseDir, dir);
      results.push({ backupPath: fullPath, filePath, timestamp, source });
    }
  }
  return results;
}

export async function GET(req: NextRequest) {
  const guard = requireLocal(req);
  if (guard) return guard;

  const repoPath = req.nextUrl.searchParams.get("repoPath");
  if (!repoPath) {
    return NextResponse.json({ error: "repoPath required" }, { status: 400 });
  }
  if (!isRepoAllowed(repoPath)) {
    return NextResponse.json({ error: "Repo not in allowlist" }, { status: 403 });
  }

  try {
    const dir = repoBackupDir(repoPath);
    if (!fs.existsSync(dir)) {
      return NextResponse.json({ backups: [] });
    }

    const backups = walkBackups(dir, dir);
    backups.sort((a, b) => b.timestamp - a.timestamp);

    const perFile = new Map<string, BackupEntry[]>();
    for (const b of backups) {
      if (!perFile.has(b.filePath)) perFile.set(b.filePath, []);
      const arr = perFile.get(b.filePath)!;
      if (arr.length < MAX_BACKUPS_PER_FILE) arr.push(b);
    }

    const pruned: BackupEntry[] = [];
    for (const arr of perFile.values()) pruned.push(...arr);
    pruned.sort((a, b) => b.timestamp - a.timestamp);

    return NextResponse.json({ backups: pruned });
  } catch {
    return internalError();
  }
}
