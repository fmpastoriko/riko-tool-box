import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateCrossword,
  type CrosswordClue,
} from "./crosswordPuzzle.ts";

const WORDS = [
  "KATA",
  "ATAP",
  "PAKAT",
  "TAPAK",
  "KAPAL",
  "TAMAN",
  "MAKAN",
  "PANTAI",
  "KAKAP",
  "KARTU",
  "KERTAS",
  "KUMPUL",
  "TANGAN",
  "KANTOR",
  "PASAR",
  "KEPALA",
  "KAKTUS",
  "TAMBAK",
  "PAKAIAN",
  "KAMPUNG",
];

const CLUES: CrosswordClue[] = WORDS.map((word) => ({
  word,
  clue: `Clue for ${word}`,
}));

const PRIORITY = ["KATA", "ATAP", "PAKAT"];

test("priority review words are placed in every generated grid", () => {
  for (let run = 0; run < 20; run++) {
    const puzzle = generateCrossword({
      clues: CLUES,
      priorityWords: PRIORITY,
      targetCount: 8,
    });
    assert.ok(puzzle, "puzzle generated");
    const placed = new Set(puzzle.placements.map((p) => p.word));
    for (const word of PRIORITY) {
      assert.ok(placed.has(word), `${word} placed on run ${run + 1}`);
    }
  }
});
