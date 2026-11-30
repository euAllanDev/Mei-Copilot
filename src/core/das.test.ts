import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoDas, gerarIcsDas } from "./das.ts";

test("ICS com 12 eventos no dia 20", () => {
  const ics = gerarIcsDas(2027);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.includes("VERSION:2.0\r\n"));
  assert.ok(ics.includes("PRODID:"));
  assert.ok(ics.trimEnd().endsWith("END:VCALENDAR"));
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 12);
  for (let m = 1; m <= 12; m++) assert.ok(ics.includes(`DTSTART;VALUE=DATE:2027${String(m).padStart(2, "0")}20`));
  assert.equal(ics.match(/SUMMARY:Pagar DAS do MEI/g)?.length, 12);
  assert.equal(ics.match(/TRIGGER:-P2D/g)?.length, 12);
  const uids = ics.match(/UID:.*/g) ?? [];
  assert.equal(new Set(uids).size, 12);
  assert.ok(!/[^\r]\n/.test(ics), "toda quebra de linha é CRLF");
});

test("avisoDas do dia 15 ao 20", () => {
  assert.deepEqual(avisoDas("2026-11-15"), { venceEm: "2026-11-20", dias: 5 });
  assert.deepEqual(avisoDas("2026-11-20"), { venceEm: "2026-11-20", dias: 0 });
  assert.equal(avisoDas("2026-11-14"), null);
  assert.equal(avisoDas("2026-11-21"), null);
});
