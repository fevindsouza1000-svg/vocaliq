"use client";
import { useEffect, useState } from "react";
import { Mic, Square, Waves } from "lucide-react";
import { useMicrophone, useEngineSnapshot } from "@/hooks/useMicrophone";
import { saveEquipmentCheck, useEquipmentCheck } from "@/hooks/useStore";
import { toDbfs, clippingRatio } from "@/lib/audio/level";
import { measureNoiseFloor } from "@/lib/audio/noise";
import { Button, Notice, Pill } from "@/components/ui/primitives";
import { LevelMeter, Waveform } from "./visualizers";
import { PermissionError } from "./PermissionError";

const MEASURE_SECONDS = 3;

/**
 * Microphone check: verifies capture works, shows live level, and measures
 * the room's background noise floor. The noise floor is stored locally and
 * later used to qualify the confidence of assessment measurements.
 */
export function MicCheck() {
  const mic = useMicrophone("Microphone check");
  const snap = useEngineSnapshot(mic.engine, 15);
  const saved = useEquipmentCheck();
  const [measuring, setMeasuring] = useState<number | null>(null);
  const [clipWarn, setClipWarn] = useState(false);

  // Clipping watch.
  useEffect(() => {
    if (!mic.engine) return;
    return mic.engine.subscribe((s) => {
      if (clippingRatio(s.waveform) > 0.002) setClipWarn(true);
    });
  }, [mic.engine]);

  async function measureNoise() {
    if (!mic.engine) return;
    setMeasuring(MEASURE_SECONDS);
    const r = await measureNoiseFloor(mic.engine, MEASURE_SECONDS, setMeasuring);
    setMeasuring(null);
    if (!r) return;
    saveEquipmentCheck({
      micLabel: mic.session?.deviceLabel ?? null,
      sampleRate: mic.session?.sampleRate ?? null,
      noiseFloorDbfs: r.dbfs,
      noiseClass: r.noiseClass,
    });
  }

  const db = snap ? toDbfs(snap.frame.rms) : null;

  return (
    <div className="flex flex-col gap-5">
      {mic.status !== "live" ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={mic.start} disabled={mic.status === "starting"}>
            <Mic size={16} /> {mic.status === "starting" ? "Waiting for permission…" : "Start microphone"}
          </Button>
          <p className="text-xs text-paper-mute">Your browser will ask for permission. Audio is analysed on this device and never uploaded.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-paper-dim">
              <span className="rec-dot h-2 w-2 rounded-full bg-rec" />
              <span className="truncate">{mic.session?.deviceLabel}</span>
              <span className="font-mono text-xs text-paper-mute tabular">{mic.session?.sampleRate} Hz</span>
            </div>
            <Button variant="secondary" onClick={mic.stop} className="h-9 px-4">
              <Square size={13} /> Stop
            </Button>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-950/60 p-4">
            <Waveform engine={mic.engine} />
            <LevelMeter engine={mic.engine} className="mt-3" />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-paper-faint tabular">
              <span>-60 dBFS</span>
              <span className="text-paper-mute">{db !== null ? `${db.toFixed(0)} dBFS` : "—"}</span>
              <span>0</span>
            </div>
          </div>
          {clipWarn && (
            <Notice tone="warn">
              Your input is clipping (hitting maximum level). Move a little further from the microphone or lower its input gain in your system settings — clipped audio distorts tone and pitch analysis.
            </Notice>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={measureNoise} disabled={measuring !== null}>
              <Waves size={16} />
              {measuring !== null ? `Stay quiet… ${measuring}` : "Measure room noise (3 s)"}
            </Button>
            <p className="text-xs text-paper-mute">Stay silent while we listen to the background.</p>
          </div>
        </>
      )}

      {mic.error && <PermissionError kind="microphone" error={mic.error} />}

      {saved?.noiseFloorDbfs != null && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-paper-dim">
          <span>Last noise measurement:</span>
          <span className="font-mono tabular text-paper">{saved.noiseFloorDbfs} dBFS</span>
          <Pill tone={saved.noiseClass === "quiet" ? "tune" : saved.noiseClass === "moderate" ? "warn" : "off"}>
            {saved.noiseClass === "quiet" ? "Quiet room" : saved.noiseClass === "moderate" ? "Some background noise" : "Noisy — results will be less reliable"}
          </Pill>
        </div>
      )}
    </div>
  );
}
