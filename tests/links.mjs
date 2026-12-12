import test from "node:test";
import assert from "node:assert/strict";
import { destination, tracked, csvCell } from "../lib/logic.ts";
test("keep query and fragment", () => {
  const u = new URL(
    tracked("https://example.org/a?lang=hi&utm_source=event#part", "abc"),
  );
  assert.equal(u.searchParams.get("utm_source"), "event");
  assert.equal(u.searchParams.get("lang"), "hi");
  assert.equal(u.searchParams.get("utm_campaign"), "abc");
  assert.equal(u.hash, "#part");
});
test("reject invalid targets and loops", () => {
  for (const target of [
    "http://example.org",
    "javascript:alert(1)",
    "https://example.org/r/a",
    "https://user@example.net",
  ])
    assert.throws(() => destination(target, "https://example.org"));
});
test("escape spreadsheet cells", () =>
  assert.equal(csvCell("=SUM(1)"), '"\'=SUM(1)"'));
