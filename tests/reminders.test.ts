import test from "node:test";
import assert from "node:assert/strict";
import { due } from "../apps/api/src/reminders.ts";
test("T15 Budapest missing and repeated hours and short months", () => {
  const rule = {
    frequency: "weekly",
    day: 7,
    time: "02:30",
    zone: "Europe/Budapest",
  };
  assert.equal(due(rule, Date.parse("2026-03-29T00:59Z")), null);
  assert.equal(due(rule, Date.parse("2026-03-29T01:00Z")), "2026-3-29");
  for (const hour of ["00", "01"])
    assert.equal(
      due(rule, Date.parse("2026-10-25T" + hour + ":30Z")),
      "2026-10-25",
    );
  assert.equal(
    due(
      { ...rule, day: 31, frequency: "monthly" },
      Date.parse("2024-02-29T12:00Z"),
    ),
    "2024-2-29",
  );
});
