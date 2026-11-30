import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CircleCheck,
  Clock3,
  Heart,
  Languages,
  Leaf,
  Mic,
  Moon,
  Pill,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Sunrise,
  Sun,
  Trash2,
  TriangleAlert,
  Utensils,
  Volume2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  currentSlot,
  REMINDER_DELAY_MS,
  initialMedicines,
  isQuestion,
  localDay,
  markTaken,
  parseMedicine,
  readMedicines,
  sameMedicine,
  type Language,
  type Medicine,
  type Slot,
} from "@/lib/medicines";
import { languages, medicineSpeech, samples, translations } from "@/lib/translations";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DavaSathi — Your daily medicine companion" },
      {
        name: "description",
        content:
          "Track your daily medicines with a caring voice in Telugu, Hindi, Tamil, or English. Private, on-device reminders and a simple daily pillbox.",
      },
      { property: "og:title", content: "DavaSathi — Your daily medicine companion" },
      {
        property: "og:description",
        content:
          "A little care, every day. Your medicines and spoken reminders in your language, saved on your device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: { [index: number]: { [index: number]: { transcript: string } } };
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
type Notice = { text: string; warning: boolean };
const slots: Slot[] = ["morning", "afternoon", "night"];
const slotIcons = { morning: Sunrise, afternoon: Sun, night: Moon };
const colorKeys = {
  white: "colorWhite",
  yellow: "colorYellow",
  pink: "colorPink",
  blue: "colorBlue",
} as const;
function PillVisual({ medicine }: { medicine: Medicine }) {
  return (
    <div className="pill-visual-space" aria-hidden="true">
      <span className={`pill-visual pill-${medicine.color} ${medicine.shape}`} />
    </div>
  );
}
function Index() {
  const [language, setLanguage] = useState<Language>("en");
  const [medicines, setMedicines] = useState<Medicine[]>(initialMedicines);
  const [loaded, setLoaded] = useState(false);
  const [day, setDay] = useState("");
  const [dateLabel, setDateLabel] = useState("");
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reminderId, setReminderId] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [snooze, setSnooze] = useState<{ id: string; dueAt: number } | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const t = translations[language];
  const locale = languages.find((l) => l.id === language)?.locale ?? "en-IN";
  useEffect(() => {
    try {
      const raw = localStorage.getItem("davasathi-v1");
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (saved && typeof saved === "object") {
          const s = saved as Record<string, unknown>;
          const meds = readMedicines(s["medicines"]);
          if (meds) setMedicines(meds);
          if (["en", "te", "hi", "ta"].includes(String(s["language"])))
            setLanguage(s["language"] as Language);
          const snoozed = s["snooze"];
          if (snoozed && typeof snoozed === "object") {
            const sn = snoozed as Record<string, unknown>;
            if (typeof sn["id"] === "string" && typeof sn["dueAt"] === "number")
              setSnooze({ id: sn["id"], dueAt: sn["dueAt"] });
          }
        }
      }
    } catch {
      setNotice({ text: translations.en.storage, warning: true });
    }
    setDay(localDay());
    setLoaded(true);
    return () => {
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem("davasathi-v1", JSON.stringify({ medicines, language, snooze }));
    } catch {
      setNotice({ text: translations[language].storage, warning: true });
    }
  }, [medicines, language, snooze, loaded]);
  useEffect(() => {
    function tick() {
      const now = new Date();
      setDay(localDay(now));
      setDateLabel(
        now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }),
      );
    }
    tick();
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, [locale]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!snooze || !loaded) return;
    const timer = window.setTimeout(
      () => {
        const m = medicines.find((item) => item.id === snooze.id);
        setSnooze(null);
        if (m && m.takenOn !== localDay()) {
          setReminderId(m.id);
          speak(medicineSpeech(m, language));
        }
      },
      Math.max(0, snooze.dueAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [snooze, loaded, medicines, language]);
  function speak(text: string) {
    if (!("speechSynthesis" in window)) {
      setNotice((previous) => previous ?? { text: t.voiceUnavailable, warning: true });
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.rate = 0.85;
    const voice =
      window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ??
      window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(language));
    if (voice) utterance.voice = voice;
    utterance.onerror = (event) => {
      if (event.error !== "canceled" && event.error !== "interrupted")
        setNotice((previous) => previous ?? { text: t.voiceUnavailable, warning: true });
    };
    window.speechSynthesis.speak(utterance);
  }
  function notify(text: string, warning = false) {
    setNotice({ text, warning });
    speak(text);
  }
  function take(m: Medicine) {
    const result = markTaken(m, localDay());
    if (result.duplicate) {
      notify(t.duplicate, true);
      return;
    }
    setMedicines((prev) => prev.map((item) => (item.id === m.id ? result.medicine : item)));
    setNotice({ text: `${m.name} — ${t.done}`, warning: false });
    if (snooze?.id === m.id) setSnooze(null);
    window.speechSynthesis?.cancel();
    setReminderId(null);
  }
  function processCommand(text: string) {
    if (!text.trim()) return;
    setInput(text);
    if (isQuestion(text)) {
      const lower = text.toLowerCase();
      const named = medicines.find(
        (m) =>
          lower.includes(m.name.toLowerCase()) ||
          lower.includes(m.name.toLowerCase().split(" ")[0] ?? m.name.toLowerCase()),
      );
      if (named) {
        if (named.takenOn === localDay()) notify(t.duplicate, true);
        else notify(medicineSpeech(named, language));
        return;
      }
      const scheduled = medicines.filter((m) => m.slot === currentSlot(new Date().getHours()));
      const due = scheduled.filter((m) => m.takenOn !== localDay());
      if (due.length)
        notify(`${t.scheduled}: ${due.map((m) => medicineSpeech(m, language)).join(" ")}`);
      else if (scheduled.length) notify(t.duplicate, true);
      else notify(t.noDue);
      return;
    }
    const parsed = parseMedicine(text);
    if (!parsed) {
      notify(t.invalid, true);
      return;
    }
    const exists = medicines.find(
      (m) =>
        sameMedicine(m.name, parsed.name) ||
        (!/\d/.test(parsed.name) &&
          m.name.toLowerCase().startsWith(parsed.name.toLowerCase() + " ")),
    );
    if (exists) {
      notify(exists.takenOn === localDay() ? t.duplicate : t.exists, true);
      return;
    }
    setMedicines((prev) => [...prev, { ...parsed, id: crypto.randomUUID(), takenOn: null }]);
    notify(`${t.added}: ${parsed.name}`);
    setInput("");
  }
  function toggleMicrophone() {
    if (listening) {
      recognition.current?.stop();
      setListening(false);
      return;
    }
    const w = window as SpeechWindow;
    const Constructor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Constructor) {
      notify(t.unsupported, true);
      return;
    }
    window.speechSynthesis?.cancel();
    const rec = new Constructor();
    rec.lang = locale;
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript;
      if (text) processCommand(text);
    };
    rec.onerror = () => {
      setListening(false);
      setNotice({ text: t.micError, warning: true });
    };
    rec.onend = () => setListening(false);
    recognition.current = rec;
    try {
      rec.start();
      setListening(true);
      setNotice(null);
    } catch {
      setNotice({ text: t.micError, warning: true });
    }
  }
  function testReminder() {
    const m =
      medicines.find((item) => item.slot === "morning" && /telma/i.test(item.name)) ??
      medicines.find((item) => item.slot === "morning") ??
      medicines[0];
    if (!m) {
      notify(t.noDue);
      return;
    }
    if (m.takenOn === localDay()) {
      notify(t.duplicate, true);
      return;
    }
    setReminderId(m.id);
    speak(
      m.slot === "morning" && /telma/i.test(m.name) && m.food === "after"
        ? t.alarm
        : medicineSpeech(m, language),
    );
  }
  const takenCount = medicines.filter((m) => m.takenOn === day && day !== "").length;
  const reminder = medicines.find((m) => m.id === reminderId);
  const removing = medicines.find((m) => m.id === removeId);
  return (
    <div>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark">
              <Pill size={27} strokeWidth={1.9} />
            </div>
            <div>
              <div className="brand-name">
                Dava<span>Sathi</span>
              </div>
              <div className="brand-sub">{t.tagline}</div>
            </div>
          </div>
          <div className="privacy">
            <ShieldCheck />
            {t.private}
          </div>
        </div>
      </header>
      <main className="main-shell">
        <div className="language-row">
          <div className="language-label">
            <Languages size={17} />
            {t.choose}
          </div>
          <div className="language-options" role="group" aria-label={t.choose}>
            {languages.map((l) => (
              <Button
                key={l.id}
                variant="language"
                aria-pressed={language === l.id}
                aria-label={l.english}
                onClick={() => {
                  recognition.current?.abort();
                  setListening(false);
                  window.speechSynthesis?.cancel();
                  setLanguage(l.id);
                  setNotice(null);
                }}
                lang={l.id}
              >
                {language === l.id && <Check size={14} />} {l.name}
              </Button>
            ))}
          </div>
        </div>
        <section className="page-intro">
          <div>
            <div className="intro-eyebrow">
              <Leaf />
              {t.help}
            </div>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>
          <Button variant="reminder" onClick={testReminder} disabled={!loaded}>
            <Bell size={17} />
            {t.test}
          </Button>
        </section>
        <section className="voice-panel" aria-labelledby="voice-heading">
          <div className="voice-heading">
            <AudioLines />
            <h2 id="voice-heading">{t.voiceTitle}</h2>
          </div>
          <p>{t.voiceSub}</p>
          <div className="voice-workspace">
            <div className="microphone-area">
              <Button
                variant="voice"
                onClick={toggleMicrophone}
                disabled={!loaded}
                data-listening={listening}
                aria-label={listening ? t.listening : t.tap}
                aria-pressed={listening}
              >
                {listening ? <Square /> : <Mic />}
              </Button>
              <div className="microphone-label">{listening ? t.listening : t.tap}</div>
            </div>
            <div className="input-area">
              <label htmlFor="voice-command">{t.or}</label>
              <form
                className="command-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  processCommand(input);
                }}
              >
                <input
                  id="voice-command"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.placeholder}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="send-button"
                  aria-label={t.send}
                  title={t.send}
                  disabled={!loaded || !input.trim()}
                >
                  <Send size={18} />
                </Button>
              </form>
            </div>
          </div>
          <div className="sample-section">
            <div className="sample-label">{t.try}</div>
            <div className="sample-list">
              {samples[language].map((phrase) => (
                <Button
                  key={phrase}
                  variant="phrase"
                  onClick={() => processCommand(phrase)}
                  disabled={!loaded}
                >
                  <Sparkles />
                  <span>“{phrase}”</span>
                </Button>
              ))}
            </div>
          </div>
        </section>
        {notice && (
          <div
            className={`feedback ${notice.warning ? "warning" : ""}`}
            role={notice.warning ? "alert" : "status"}
          >
            {notice.warning ? <TriangleAlert /> : <CircleCheck />}
            <span className="feedback-text">{notice.text}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              aria-label={t.cancel}
              onClick={() => setNotice(null)}
            >
              <X />
            </Button>
          </div>
        )}
        <section className="pillbox-section" aria-labelledby="pillbox-heading">
          <div className="section-top">
            <div>
              <h2 id="pillbox-heading">{t.pillbox}</h2>
              <p>{t.pillboxSub}</p>
            </div>
            <div className="daily-progress">
              <div className="daily-progress-text">
                <CircleCheck />
                <strong>
                  {takenCount} / {medicines.length}
                </strong>{" "}
                {t.taken}
              </div>
              <progress
                value={takenCount}
                max={Math.max(1, medicines.length)}
                aria-label={`${takenCount} / ${medicines.length} ${t.taken}`}
              />
            </div>
          </div>
          <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Clock3 size={13} />
            <span>
              {t.today}
              {dateLabel ? ` · ${dateLabel}` : ""}
            </span>
          </div>
          <div className="pillbox-grid">
            {slots.map((slot) => {
              const Icon = slotIcons[slot];
              const items = medicines.filter((m) => m.slot === slot);
              return (
                <section key={slot} className={`slot-card slot-${slot}`} aria-label={t[slot]}>
                  <div className="slot-header">
                    <div className="slot-icon">
                      <Icon />
                    </div>
                    <div>
                      <h3>{t[slot]}</h3>
                      <div className="slot-time">{t[`${slot}Time`]}</div>
                    </div>
                    <div className="slot-count">
                      {items.length} {items.length === 1 ? t.tablet : t.tablets}
                    </div>
                  </div>
                  {items.length === 0 ? (
                    <div className="empty-slot">{t.empty}</div>
                  ) : (
                    items.map((m) => (
                      <article className="medicine-item" key={m.id}>
                        <div className="medicine-identity">
                          <PillVisual medicine={m} />
                          <div className="medicine-info">
                            <h4>{m.name}</h4>
                            <p>
                              {t[colorKeys[m.color]]} · {t[m.shape]}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="remove-button"
                            aria-label={`${t.remove} ${m.name}`}
                            title={t.remove}
                            onClick={() => setRemoveId(m.id)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                        <div className="food-badge">
                          <Utensils />
                          {t[m.food]}
                        </div>
                        <Button
                          variant="ghost"
                          className="speak-button"
                          onClick={() => {
                            if (m.takenOn === localDay()) notify(t.duplicate, true);
                            else speak(medicineSpeech(m, language));
                          }}
                        >
                          <Volume2 />
                          {t.speak}
                        </Button>
                        <Button
                          variant={m.takenOn === day && day !== "" ? "taken" : "take"}
                          onClick={() => take(m)}
                          disabled={!loaded}
                        >
                          {m.takenOn === day && day !== "" ? <CheckCheck /> : <Check />}
                          {m.takenOn === day && day !== "" ? t.done : t.mark}
                        </Button>
                      </article>
                    ))
                  )}
                </section>
              );
            })}
          </div>
          <div className="safety-note">
            <ShieldCheck />
            <div>
              <strong>{t.safe}</strong> {t.demo}
            </div>
          </div>
        </section>
        <footer className="app-footer">
          <div className="footer-care">
            <Heart />
            {t.footer}
          </div>
          <div className="footer-right">
            <div className="footer-saved">
              <ShieldCheck />
              {t.saved}
            </div>
            <div>{t.snoozeNote}</div>
          </div>
        </footer>
      </main>
      <Dialog
        open={Boolean(reminder)}
        onOpenChange={(open) => {
          if (!open) {
            setReminderId(null);
            window.speechSynthesis?.cancel();
          }
        }}
      >
        <DialogContent className="reminder-modal">
          <div className="alarm-circle">
            <BellRing />
          </div>
          <DialogTitle>{t.reminder}</DialogTitle>
          <DialogDescription>{t.reminderSub}</DialogDescription>
          {reminder && (
            <>
              <div className="modal-medicine">
                <PillVisual medicine={reminder} />
                <div>
                  <div className="modal-medicine-name">{reminder.name}</div>
                  <div className="modal-medicine-detail">
                    {t[reminder.slot]} · {t[reminder.food]}
                  </div>
                </div>
              </div>
              <Button variant="take" onClick={() => take(reminder)}>
                <Check />
                {t.mark}
              </Button>
              <Button
                variant="outline"
                className="snooze-button"
                onClick={() => {
                    setSnooze({ id: reminder.id, dueAt: Date.now() + REMINDER_DELAY_MS });
                  setReminderId(null);
                  notify(t.snoozed);
                }}
              >
                <Clock3 />
                {t.remind}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) setRemoveId(null);
        }}
      >
        <DialogContent className="w-[calc(100%-32px)] max-w-sm">
          <DialogTitle>{t.removeTitle}</DialogTitle>
          <DialogDescription>{t.removeDesc}</DialogDescription>
          <p className="font-semibold">{removing?.name}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setRemoveId(null)}>
              {t.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setMedicines((prev) => prev.filter((m) => m.id !== removeId));
                if (snooze?.id === removeId) setSnooze(null);
                setRemoveId(null);
              }}
            >
              <Trash2 />
              {t.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
