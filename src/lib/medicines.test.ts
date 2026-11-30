import { describe, it, expect } from "vitest";
import {
  REMINDER_DELAY_MS,
  parseMedicine,
  markTaken,
  initialMedicines,
  currentSlot,
  sameMedicine,
  localDay,
  readMedicines,
} from "./medicines";
describe("medicine safety and commands", () => {
  it("snoozes reminders for exactly 10 minutes", () => {
    expect(REMINDER_DELAY_MS).toBe(600000);
  });
  it("parses morning white round Telma 40 after breakfast", () => {
    expect(parseMedicine("Add white round BP tablet Telma 40 morning after breakfast")).toEqual({
      name: "Telma 40",
      color: "white",
      shape: "round",
      slot: "morning",
      food: "after",
    });
  });
  it("parses yellow Metformin at night before dinner", () => {
    expect(parseMedicine("Add yellow sugar tablet Metformin night before dinner")).toEqual({
      name: "Metformin",
      color: "yellow",
      shape: "round",
      slot: "night",
      food: "before",
    });
  });
  it("does not guess timing when missing", () => {
    expect(parseMedicine("Add Telma 40")).toBeNull();
  });
  it("blocks another dose on the same day", () => {
    const m = initialMedicines[0];
    if (!m) throw new Error("Missing fixture");
    const first = markTaken(m, "2026-11-30");
    const second = markTaken(first.medicine, "2026-11-30");
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.medicine.takenOn).toBe("2026-11-30");
  });
  it("allows tracking again on the next local day", () => {
    const m = initialMedicines[0];
    if (!m) throw new Error("Missing fixture");
    expect(markTaken({ ...m, takenOn: "2026-11-30" }, "2026-12-01").duplicate).toBe(false);
  });
  it("parses regional time and meal terms", () => {
    expect(parseMedicine("పసుపు మాత్ర Metformin రాత్రి భోజనానికి ముందు చేర్చు")?.slot).toBe(
      "night",
    );
    expect(parseMedicine("जोड़ें Telma 40 सुबह नाश्ते के बाद")?.food).toBe("after");
    expect(parseMedicine("சேர் Metformin இரவு உணவுக்கு முன்")?.food).toBe("before");
  });
  it("compares duplicate names regardless of spaces and case", () => {
    expect(sameMedicine("Telma 40", "telma40")).toBe(true);
    expect(sameMedicine("Telma 40", "Telma 80")).toBe(false);
  });
  it("uses local calendar dates", () => {
    expect(localDay(new Date(2026, 10, 30, 23, 59))).toBe("2026-11-30");
  });
  it("rejects malformed stored medication data", () => {
    expect(readMedicines([{ name: "Bad" }])).toBeNull();
    expect(readMedicines(initialMedicines)).toEqual(initialMedicines);
  });
  it("selects a scheduled time slot at day boundaries", () => {
    expect(currentSlot(9)).toBe("morning");
    expect(currentSlot(12)).toBe("afternoon");
    expect(currentSlot(17)).toBe("night");
  });
});
