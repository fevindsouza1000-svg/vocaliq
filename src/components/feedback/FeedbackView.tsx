"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Copy, Send } from "lucide-react";
import { useResults } from "@/hooks/useStore";
import { cloudConfigured } from "@/lib/cloud/client";
import {
  DEVICE_REPORT_KEY,
  EMPTY_ANSWERS,
  feedbackAsText,
  hasContent,
  matchFeedback,
  submitFeedback,
  type FeedbackAnswers,
} from "@/lib/cloud/feedback";
import {
  Button,
  Card,
  CardTitle,
  Notice,
  cx,
} from "@/components/ui/primitives";

const input =
  "w-full rounded-xl border border-ink-600 bg-ink-850 px-3 py-2.5 text-[15px] text-paper placeholder:text-paper-faint focus:border-brass focus:outline-none";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm text-paper">{label}</span>
      {hint && (
        <span className="mt-0.5 block text-xs text-paper-mute">{hint}</span>
      )}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm text-paper">{label}</legend>
      <div
        className="mt-2 flex flex-wrap gap-2"
        role="radiogroup"
        aria-label={label}
      >
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(value === v ? ("" as T) : v)}
            className={cx(
              "h-9 rounded-full border px-3.5 text-sm",
              value === v
                ? "border-brass bg-brass/10 text-paper"
                : "border-ink-600 text-paper-dim hover:text-paper",
            )}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FeedbackView() {
  const results = useResults();
  const [a, setA] = useState<FeedbackAnswers>(EMPTY_ANSWERS);
  const [deviceReport, setDeviceReport] = useState("");
  const [includeMatch, setIncludeMatch] = useState(true);
  const [contact, setContact] = useState("");
  const [trap, setTrap] = useState(""); // honeypot: hidden from people, filled by bots
  const [state, setState] = useState<
    "editing" | "sending" | "sent" | "error" | "offline"
  >("editing");
  const [ref, setRef] = useState("");
  const [copied, setCopied] = useState(false);

  // A report handed over by the Device check ("Send with feedback").
  useEffect(() => {
    const r = sessionStorage.getItem(DEVICE_REPORT_KEY);
    if (r) {
      sessionStorage.removeItem(DEVICE_REPORT_KEY);
      queueMicrotask(() => setDeviceReport(r));
    }
  }, []);

  const set =
    <K extends keyof FeedbackAnswers>(k: K) =>
    (v: FeedbackAnswers[K]) =>
      setA((x) => ({ ...x, [k]: v }));
  const text = (k: keyof FeedbackAnswers, placeholder: string, rows = 3) => (
    <textarea
      rows={rows}
      value={a[k]}
      onChange={(e) => set(k)(e.target.value as never)}
      placeholder={placeholder}
      maxLength={2000}
      className={input}
    />
  );
  const match = matchFeedback(results ?? []);
  const canSend = hasContent(a, deviceReport) && state !== "sending";

  async function send() {
    const id = crypto.randomUUID();
    setRef(id.slice(0, 8));
    if (trap) return setState("sent");
    setState("sending");
    setState(
      await submitFeedback({
        id,
        answers: a,
        deviceReport,
        match: includeMatch ? match : null,
        contact,
      }),
    );
  }

  if (state === "sent")
    return (
      <Card>
        <h2 className="mb-2 flex items-center gap-2 font-display text-3xl">
          <Check className="text-tune" size={26} /> Thank you
        </h2>
        <p className="text-sm text-paper-dim">
          Your feedback was sent{ref ? ` (reference ${ref})` : ""}. It helps us
          see how VocalIQ works on real devices and voices.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() => (
              setA(EMPTY_ANSWERS),
              setDeviceReport(""),
              setContact(""),
              setState("editing")
            )}
          >
            Send more feedback
          </Button>
          <Link
            href="/"
            className="inline-flex h-11 items-center px-3 text-sm text-paper-dim underline-offset-4 hover:text-paper hover:underline"
          >
            Back to the dashboard
          </Link>
        </div>
      </Card>
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) void send();
      }}
    >
      <Card>
        <CardTitle>Your setup</CardTitle>
        <div className="grid gap-5">
          <Field
            label="Device, browser and microphone"
            hint="For example: iPhone 15, Safari, built-in mic — or Windows laptop, Chrome, USB headset."
          >
            <input
              value={a.device}
              onChange={(e) => set("device")(e.target.value)}
              maxLength={300}
              className={input}
              autoComplete="off"
            />
          </Field>
          <Choice
            label="Did you use headphones?"
            value={a.headphones}
            onChange={set("headphones")}
            options={[
              ["yes", "Yes"],
              ["no", "No"],
              ["sometimes", "Some of the time"],
            ]}
          />
          <Choice
            label="Singing background"
            value={a.background}
            onChange={set("background")}
            options={[
              ["none", "None"],
              ["some lessons", "Some lessons"],
              ["trained", "Trained"],
              ["professional", "Professional"],
            ]}
          />
          <Choice
            label="Tradition"
            value={a.tradition}
            onChange={set("tradition")}
            options={[
              ["Western", "Western"],
              ["Hindustani", "Hindustani"],
              ["both", "Both"],
              ["other", "Other"],
            ]}
          />
        </div>
      </Card>

      <Card>
        <CardTitle>How it worked</CardTitle>
        <div className="grid gap-5">
          <Field
            label="Did the live pitch display follow your voice?"
            hint="If not, when did it lose you?"
          >
            {text("pitchFollowed", "e.g. Yes, except on very quiet notes")}
          </Field>
          <Field
            label="Did any result feel wrong?"
            hint="Which one, what did it say, and what did you expect?"
          >
            {text(
              "wrongResult",
              "e.g. Pitch matching said 80¢ flat, but the tuner showed me on the note",
            )}
          </Field>
          <Field label="Did the camera find your face throughout the camera step?">
            {text(
              "camera",
              "e.g. Yes / lost it when I turned my head / didn't try",
              2,
            )}
          </Field>
          <Field
            label="Do My Voice and My Routine describe you fairly?"
            hint="What would you change?"
          >
            {text("profileFair", "")}
          </Field>
          <Field label="Was any instruction unclear, or any button hard to find?">
            {text("unclear", "", 2)}
          </Field>
          <Field label="Did anything stop working, freeze or show an error?">
            {text(
              "broken",
              "What you did, what you expected, what happened",
              2,
            )}
          </Field>
          <Field label="Anything else?">{text("other", "", 2)}</Field>
        </div>
      </Card>

      <Card>
        <CardTitle>Attachments</CardTitle>
        <div className="grid gap-5">
          <Field
            label="Device check report"
            hint="Run the Device check, press “Send with feedback” or “Copy report”, and paste it here."
          >
            <textarea
              rows={4}
              value={deviceReport}
              onChange={(e) => setDeviceReport(e.target.value)}
              maxLength={15000}
              className={cx(input, "font-mono text-xs")}
              placeholder="Paste the report here"
            />
            <Link
              href="/check"
              className="mt-2 inline-block text-xs text-brass hover:underline"
            >
              Open the Device check
            </Link>
          </Field>
          <label className="flex items-start gap-3 text-sm text-paper-dim">
            <input
              type="checkbox"
              checked={includeMatch}
              onChange={(e) => setIncludeMatch(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--color-brass)]"
              disabled={match.length === 0}
            />
            <span>
              Include my “Did this match what you sang?” answers{" "}
              <span className="text-paper-mute">
                (
                {match.length === 0
                  ? "none yet — answer them under saved results"
                  : `${match.length}: exercise, your answer, and the result's confidence and room noise; no audio, no scores`}
                )
              </span>
            </span>
          </label>
          <Field
            label="Email (optional)"
            hint="Only if you're happy for us to ask a follow-up question."
          >
            <input
              type="email"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={150}
              className={input}
              autoComplete="email"
            />
          </Field>
          <input
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
            name="website"
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />
        </div>
      </Card>

      {state === "error" && (
        <Notice tone="off">
          Sending failed. Check your connection and try again — or copy your
          answers and send them to the person who invited you.
        </Notice>
      )}
      {(state === "offline" || !cloudConfigured()) && (
        <Notice tone="warn">
          Sending isn&apos;t available on this copy of VocalIQ. Copy your
          answers and send them to the person who invited you.
        </Notice>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!canSend || !cloudConfigured()}>
          <Send size={15} />{" "}
          {state === "sending" ? "Sending…" : "Send feedback"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={!hasContent(a, deviceReport)}
          onClick={async () => {
            await navigator.clipboard
              ?.writeText(feedbackAsText(a, deviceReport))
              .catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <Copy size={14} /> {copied ? "Copied" : "Copy my answers"}
        </Button>
      </div>
      <p className="text-xs text-paper-mute">
        Sent to the VocalIQ team: your answers, the attachments you chose, and
        your browser and operating system family (for example “Chrome on
        Android”). No audio, video or IP address. If you&apos;re signed in,
        it&apos;s linked to your account. See{" "}
        <Link
          href="/privacy"
          className="underline underline-offset-2 hover:text-paper"
        >
          Privacy
        </Link>
        .
      </p>
    </form>
  );
}
