"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Drone } from "@/lib/audio/tone";
import { SA_PRESETS, midiToName, midiToFreq } from "@/lib/audio/notes";
import { Button, Card, CardTitle, Pill, cx } from "@/components/ui/primitives";

interface Props {
  a4: number;
  saMidi: number | null;
  onSaChange: (midi: number) => void;
}

/** Sa (tonic) selection and a sustained drone reference. */
export function DronePanel({ a4, saMidi, onSaChange }: Props) {
  const drone = useRef<Drone | null>(null);
  const [playing, setPlaying] = useState(false);
  const [second, setSecond] = useState<"Pa" | "Ma" | "Ni">("Pa");
  const [volume, setVolume] = useState(0.16);
  const sa = saMidi ?? 48;

  useEffect(() => () => drone.current?.stop(), []);

  const startedWith = useRef("");
  const key = `${sa}|${second}|${a4}`;

  // Restart with new settings while playing.
  useEffect(() => {
    if (playing && startedWith.current !== key) {
      startedWith.current = key;
      drone.current?.start({ saMidi: sa, second, volume, a4 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volume is applied live below, not by restarting
  }, [key, playing]);

  useEffect(() => {
    if (playing) drone.current?.setVolume(volume);
  }, [volume, playing]);

  function toggle() {
    drone.current ??= new Drone();
    if (playing) {
      drone.current.stop();
      startedWith.current = "";
      setPlaying(false);
    } else {
      // Start inside the click handler so the browser's autoplay policy allows audio.
      drone.current.start({ saMidi: sa, second, volume, a4 });
      startedWith.current = key;
      setPlaying(true);
    }
  }

  return (
    <Card id="drone">
      <CardTitle aside={playing ? <Pill tone="brass">Drone playing</Pill> : undefined}>Sa &amp; drone</CardTitle>
      <p className="mb-5 text-sm leading-relaxed text-paper-dim">
        Choose your own tonic — singers don&apos;t share one Sa. The drone is a simple synthesised reference (not a sampled tanpura) to hold your pitch against.
      </p>

      <label className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-paper-mute" htmlFor="sa-select">
        Sa (tonic)
      </label>
      <select
        id="sa-select"
        value={sa}
        onChange={(e) => onSaChange(Number(e.target.value))}
        className="mb-1 h-11 w-full rounded-xl border border-ink-600 bg-ink-850 px-3 text-paper focus:border-brass focus:outline-none"
      >
        {SA_PRESETS.map((p) => (
          <option key={p.midi} value={p.midi}>
            {p.label.startsWith(midiToName(p.midi)) ? p.label : `${midiToName(p.midi)} — ${p.label}`}
          </option>
        ))}
      </select>
      <p className="mb-5 font-mono text-[11px] text-paper-faint tabular">
        {midiToName(sa)} · {midiToFreq(sa, a4).toFixed(2)} Hz at A4 = {a4} Hz
      </p>

      <p className="mb-1.5 text-xs uppercase tracking-[0.16em] text-paper-mute">Second string</p>
      <div className="mb-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Second drone string">
        {(["Pa", "Ma", "Ni"] as const).map((s) => (
          <button
            key={s}
            role="radio"
            aria-checked={second === s}
            onClick={() => setSecond(s)}
            className={cx("h-10 rounded-lg border text-sm", second === s ? "border-brass/60 bg-brass-glow text-paper" : "border-ink-600 text-paper-dim hover:border-ink-500")}
          >
            {s}
          </button>
        ))}
      </div>

      <label className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-paper-mute" htmlFor="drone-vol">
        Volume
      </label>
      <input id="drone-vol" type="range" min={0.04} max={0.4} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="mb-6 w-full" />

      <Button onClick={toggle} variant={playing ? "secondary" : "primary"} className="w-full">
        {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Stop drone" : "Play drone"}
      </Button>
      <p className="mt-3 text-xs text-paper-faint">Use headphones while singing with the drone so the microphone hears only your voice.</p>
    </Card>
  );
}
