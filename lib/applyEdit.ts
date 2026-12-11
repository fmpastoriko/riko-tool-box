export function normalizeIndent(text: string): string {
  const lines = text.split("\n");
  const minIndent = lines
    .filter((l) => l.trim().length > 0)
    .reduce((min, l) => {
      const indent = l.match(/^(\s*)/)?.[1].length ?? 0;
      return Math.min(min, indent);
    }, Infinity);
  if (minIndent === Infinity || minIndent === 0) return text;
  return lines.map((l) => l.slice(minIndent)).join("\n");
}

export type ApplyResult =
  | { ok: true; text: string }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "ambiguous"; count: number };

function leadingWhitespace(line: string): string {
  return line.match(/^(\s*)/)?.[1] ?? "";
}

export function applyEdit(
  original: string,
  from: string,
  to: string,
): ApplyResult {
  if (from.length === 0) {
    return { ok: false, reason: "ambiguous", count: original.length + 1 };
  }

  const exactPositions: number[] = [];
  let index = original.indexOf(from);
  while (index !== -1) {
    exactPositions.push(index);
    index = original.indexOf(from, index + from.length);
  }
  if (exactPositions.length === 1) {
    const at = exactPositions[0];
    const lineStart = original.lastIndexOf("\n", at - 1) + 1;
    const prefix = original.slice(lineStart, at);
    let replacement = to;
    if (!from.includes("\n") && prefix.length > 0 && /^[ \t]+$/.test(prefix)) {
      replacement = to
        .split("\n")
        .map((line, i) => (i > 0 && line.trim() ? prefix + line : line))
        .join("\n");
    }
    return {
      ok: true,
      text:
        original.slice(0, at) + replacement + original.slice(at + from.length),
    };
  }
  if (exactPositions.length > 1) {
    return {
      ok: false,
      reason: "ambiguous",
      count: exactPositions.length,
    };
  }

  const fromNorm = normalizeIndent(from.trimEnd());
  const fromLines = fromNorm.split("\n");
  const lines = original.split("\n");
  const matchStarts: number[] = [];
  for (let i = 0; i <= lines.length - fromLines.length; i++) {
    const block = lines.slice(i, i + fromLines.length).join("\n");
    if (normalizeIndent(block) === fromNorm) matchStarts.push(i);
  }
  if (matchStarts.length === 0) return { ok: false, reason: "not_found" };
  if (matchStarts.length > 1) {
    return { ok: false, reason: "ambiguous", count: matchStarts.length };
  }

  const at = matchStarts[0];
  const block = lines.slice(at, at + fromLines.length);
  const indents = block
    .filter((l) => l.trim().length > 0)
    .map(leadingWhitespace);
  const baseIndent = indents.reduce(
    (shortest, current) =>
      current.length < shortest.length ? current : shortest,
    indents[0] ?? "",
  );
  const toLines = normalizeIndent(to)
    .split("\n")
    .map((l) => (l.trim() ? baseIndent + l : l));
  lines.splice(at, fromLines.length, ...toLines);
  return { ok: true, text: lines.join("\n") };
}
