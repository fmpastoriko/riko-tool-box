import test from "node:test";
import assert from "node:assert/strict";
import { applyEdit } from "./applyEdit.ts";

test("indents replacement to base indentation", () => {
  assert.deepEqual(
    applyEdit(
      "def f():\n    x = 1\n    y = 2\n",
      "x = 1\ny = 2",
      "x = 10\ny = 20",
    ),
    { ok: true, text: "def f():\n    x = 10\n    y = 20\n" },
  );
});

test("keeps nested indentation", () => {
  assert.deepEqual(
    applyEdit(
      "class A:\n    if x:\n        y()\n",
      "if x:\n    y()",
      "if z:\n    w()",
    ),
    { ok: true, text: "class A:\n    if z:\n        w()\n" },
  );
});

test("replaces a single exact match without expanding dollar patterns", () => {
  assert.deepEqual(applyEdit("a = 1\nb = 2", "b = 2", "b = $&3"), {
    ok: true,
    text: "a = 1\nb = $&3",
  });
});

test("rejects duplicate exact matches", () => {
  assert.deepEqual(applyEdit("a = 1\nb = 2\na = 1", "a = 1", "a = 9"), {
    ok: false,
    reason: "ambiguous",
    count: 2,
  });
});

test("rejects duplicate normalized matches", () => {
  assert.deepEqual(
    applyEdit(
      "if a:\n    x = 1\n    y = 2\nif b:\n    x = 1\n    y = 2\n",
      "  x = 1\n  y = 2",
      "  x = 9\n  y = 9",
    ),
    { ok: false, reason: "ambiguous", count: 2 },
  );
});

test("reports a missing snippet", () => {
  assert.deepEqual(applyEdit("a = 1", "zzz", "a = 2"), {
    ok: false,
    reason: "not_found",
  });
});

test("indents later lines when one-line From omits its indent", () => {
  assert.deepEqual(
    applyEdit("def f():\n    x = 1\n", "x = 1", "x = 1\ny = 2"),
    { ok: true, text: "def f():\n    x = 1\n    y = 2\n" },
  );
});

test("does not double-indent when From includes its indent", () => {
  assert.deepEqual(
    applyEdit("def f():\n    x = 1\n", "    x = 1", "    x = 1\n    y = 2"),
    { ok: true, text: "def f():\n    x = 1\n    y = 2\n" },
  );
});

test("does not change To when match starts mid-line", () => {
  assert.deepEqual(applyEdit("a = f(x)\n", "f(x)", "g(\n  x)"), {
    ok: true,
    text: "a = g(\n  x)\n",
  });
});
