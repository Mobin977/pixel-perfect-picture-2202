export type Language = "en" | "te" | "hi" | "ta";
export const REMINDER_DELAY_MS = 10 * 60 * 1000;
export type Slot = "morning" | "afternoon" | "night";
export type Medicine = {
  id: string;
  name: string;
  color: "white" | "yellow" | "pink" | "blue";
  shape: "round" | "oval";
  slot: Slot;
  food: "before" | "after";
  takenOn: string | null;
};
export const initialMedicines: Medicine[] = [
  {
    id: "telma",
    name: "Telma 40",
    color: "white",
    shape: "round",
    slot: "morning",
    food: "after",
    takenOn: null,
  },
  {
    id: "vitamin",
    name: "Vitamin D3",
    color: "pink",
    shape: "oval",
    slot: "afternoon",
    food: "after",
    takenOn: null,
  },
  {
    id: "metformin",
    name: "Metformin 500",
    color: "yellow",
    shape: "round",
    slot: "night",
    food: "before",
    takenOn: null,
  },
];
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function currentSlot(hour: number): Slot {
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "night";
}
export function sameMedicine(a: string, b: string) {
  return (
    a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") ===
    b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
  );
}
export function markTaken(
  medicine: Medicine,
  day: string,
): { medicine: Medicine; duplicate: boolean } {
  if (medicine.takenOn === day) return { medicine, duplicate: true };
  return { medicine: { ...medicine, takenOn: day }, duplicate: false };
}
export function parseMedicine(text: string): Omit<Medicine, "id" | "takenOn"> | null {
  const lower = text.toLowerCase();
  const slot: Slot | null = /morning|breakfast|ఉదయం|అల్పాహారం|सुबह|नाश्त|காலை/.test(lower)
    ? "morning"
    : /afternoon|lunch|మధ్యాహ్నం|दोपहर|மதியம்/.test(lower)
      ? "afternoon"
      : /night|evening|dinner|రాత్రి|సాయంత్రం|रात|शाम|இரவு|மாலை/.test(lower)
        ? "night"
        : null;
  const food = /before|ముందు|पहले|முன்/.test(lower)
    ? "before"
    : /after|తర్వాత|తరువాత|बाद|பின்|பிறகு/.test(lower)
      ? "after"
      : null;
  const known =
    text.match(/(?:telma|టెల్మా|टेल्मा|டெல்மா)\s*\d*/i) ??
    text.match(/(?:metformin|మెట్‌?ఫార్మిన్|मेटफॉर्मिन|மெட்ஃபார்மின்)\s*\d*/i) ??
    text.match(/vitamin\s*d\d*/i);
  const stripped = text
    .replace(/^(add|చేర్చు|జోడించు|जोड़ें|சேர்)\s*/i, "")
    .replace(/\b(white|yellow|pink|blue|round|oval|bp|sugar|tablet|pill|medicine)\b/gi, "")
    .split(
      /morning|afternoon|night|evening|before|after|ఉదయం|మధ్యాహ్నం|రాత్రి|सुबह|दोपहर|रात|காலை|மதியம்|இரவு/i,
    )[0]
    ?.trim();
  const rawName = known?.[0]?.trim() ?? stripped;
  if (!rawName || !slot || !food) return null;
  const name = rawName
    .replace(/telma|టెల్మా|टेल्मा|டெல்மா/i, "Telma")
    .replace(/metformin|మెట్‌?ఫార్మిన్|मेटफॉर्मिन|மெட்ஃபார்மின்/i, "Metformin");
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    slot,
    food,
    color: /yellow|పసుపు|पीली|மஞ்சள்/.test(lower)
      ? "yellow"
      : /pink|గులాబీ|गुलाबी|இளஞ்சிவப்பு/.test(lower)
        ? "pink"
        : /blue|నీలం|नीली|நீல/.test(lower)
          ? "blue"
          : "white",
    shape: /oval|capsule|పొడవు|अंडाकार|நீள்வட்ட/.test(lower) ? "oval" : "round",
  };
}
export function isQuestion(text: string) {
  return (
    /which|what|should i|already|ఎది|ఏది|ఏ మాత్ర|తీసుకోవాలా|कौन|कब|क्या|எந்த|எப்போது|என்ன/.test(
      text.toLowerCase(),
    ) || text.includes("?")
  );
}
export function readMedicines(value: unknown): Medicine[] | null {
  if (!Array.isArray(value)) return null;
  const valid = value.every((m: unknown) => {
    if (!m || typeof m !== "object") return false;
    const v = m as Record<string, unknown>;
    return (
      typeof v["id"] === "string" &&
      typeof v["name"] === "string" &&
      ["morning", "afternoon", "night"].includes(String(v["slot"])) &&
      ["before", "after"].includes(String(v["food"])) &&
      ["white", "yellow", "pink", "blue"].includes(String(v["color"])) &&
      ["round", "oval"].includes(String(v["shape"])) &&
      (v["takenOn"] === null || typeof v["takenOn"] === "string")
    );
  });
  return valid ? (value as Medicine[]) : null;
}
