import { test } from "node:test";
import assert from "node:assert/strict";
import {
  countSolutions,
  generatePuzzles,
  type GridCell,
  type PuzzleOptions,
} from "./arithmeticPuzzle.ts";

type CellSpec = Pick<GridCell, "type" | "value"> & { hidden?: boolean };

function oneRow(specs: CellSpec[]): GridCell[][] {
  return [
    specs.map((spec, col) => ({
      type: spec.type,
      value: spec.value,
      hidden: spec.hidden ?? false,
      row: 0,
      col,
      id: `0-${col}`,
      axis: spec.type === "operator" ? ("H" as const) : undefined,
    })),
  ];
}

function number(value: string, hidden = false): CellSpec {
  return { type: "number", value, hidden };
}

function operator(value: string, hidden = false): CellSpec {
  return { type: "operator", value, hidden };
}

const equals: CellSpec = { type: "equals", value: "=" };

test("two hidden operands have multiple solutions", () => {
  const grid = oneRow([
    number("1", true),
    operator("×"),
    number("2", true),
    equals,
    number("26"),
  ]);
  assert.ok(
    countSolutions(grid, {
      operators: ["*"],
      numberRange: [1, 20],
      allowNegative: false,
      targetEquations: 1,
      hidePercentage: 35,
      hideTargets: ["number"],
    }) >= 2,
  );
});

test("one hidden operand has a single solution", () => {
  const grid = oneRow([
    number("2"),
    operator("×"),
    number("2", true),
    equals,
    number("26"),
  ]);
  assert.equal(
    countSolutions(grid, {
      operators: ["*"],
      numberRange: [1, 20],
      allowNegative: false,
      targetEquations: 1,
      hidePercentage: 35,
      hideTargets: ["number"],
    }),
    1,
  );
});

test("hidden operator with one valid operator has a single solution", () => {
  const grid = oneRow([
    number("2"),
    operator("×", true),
    number("3"),
    equals,
    number("6"),
  ]);
  assert.equal(
    countSolutions(grid, {
      operators: ["+", "-", "*"],
      numberRange: [1, 20],
      allowNegative: false,
      targetEquations: 1,
      hidePercentage: 35,
      hideTargets: ["operator"],
    }),
    1,
  );
});

test("hidden operator with two valid operators has two solutions", () => {
  const grid = oneRow([
    number("2"),
    operator("+", true),
    number("2"),
    equals,
    number("4"),
  ]);
  assert.equal(
    countSolutions(grid, {
      operators: ["+", "*"],
      numberRange: [1, 20],
      allowNegative: false,
      targetEquations: 1,
      hidePercentage: 35,
      hideTargets: ["operator"],
    }),
    2,
  );
});

test("generated puzzles have one solution and hidden cells", () => {
  const opts: PuzzleOptions = {
    operators: ["+", "-", "*"],
    numberRange: [1, 20],
    allowNegative: false,
    targetEquations: 30,
    hidePercentage: 35,
    hideTargets: ["operator", "number"],
  };
  const puzzles = generatePuzzles(50, opts);
  assert.equal(puzzles.length, 50);
  for (const puzzle of puzzles) {
    assert.ok(
      puzzle.grid.flat().some((cell) => cell.hidden),
      "puzzle has hidden cells",
    );
    assert.equal(countSolutions(puzzle.grid, opts), 1);
  }
});
