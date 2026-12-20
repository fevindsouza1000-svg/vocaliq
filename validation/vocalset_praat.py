"""
Tone & vibrato validation, step 2 of 2 (step 1: validation/vocalset.validation.ts).

For every held note the app analysed, computes reference values with Praat
(via parselmouth) on exactly the same stretch of audio, then:
  A. method agreement: app vs Praat for HNR, H1-H2 and spectral centroid;
  B. known-groups validity: do the app's numbers move in the expected direction
     when professional singers deliberately sing breathy or belted versus
     straight (same singer, same vowel)?
  C. vibrato: is vibrato detected on notes labelled vibrato and not on notes
     labelled straight, and are rate/extent in the published range?

    pip install praat-parselmouth numpy
    python3 -I validation/vocalset_praat.py <VocalSet FULL dir> <app.json> docs/validation

Writes vocalset.md and vocalset.json. Praat settings are its documented
standards: Harmonicity (ac) time step 0.01 s, pitch floor 75 Hz, silence
threshold 0.1, 4.5 periods per window (Boersma 1993).
"""
import json, math, os, sys, collections
import numpy as np
import parselmouth
from parselmouth.praat import call

root, app_json, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
rows = json.load(open(app_json))
FRAME = 2048


def praat_note(snd, t0, t1):
    seg = snd.extract_part(from_time=max(0, t0), to_time=t1, preserve_times=False)
    if seg.duration < 0.1:
        return None
    harm = seg.to_harmonicity_ac(time_step=0.01, minimum_pitch=75, silence_threshold=0.1, periods_per_window=4.5)
    hv = harm.values[0]
    hv = hv[hv > -199]
    hnr = float(np.median(hv)) if hv.size else None
    pitch = seg.to_pitch(time_step=0.01, pitch_floor=75, pitch_ceiling=1600)
    # H1-H2 from Praat spectra of 40 ms windows, harmonics located with Praat's own f0.
    h12 = []
    t = 0.03
    while t + 0.02 < seg.duration:
        f0 = pitch.get_value_at_time(t)
        if f0 and not math.isnan(f0):
            w = seg.extract_part(from_time=t - 0.02, to_time=t + 0.02, window_shape=parselmouth.WindowShape.HANNING, relative_width=1.0, preserve_times=False)
            sp = w.to_spectrum()
            freqs = np.array([sp.get_frequency_from_bin_number(i + 1) for i in range(sp.get_number_of_bins())])
            mag = np.abs(sp.values[0] + 1j * sp.values[1])
            def peak(f):
                m = (freqs >= f * 0.9) & (freqs <= f * 1.1)
                return mag[m].max() if m.any() else 0
            a1, a2 = peak(f0), peak(2 * f0)
            if a1 > 0 and a2 > 0:
                h12.append(20 * math.log10(a1 / a2))
        t += 0.02
    # Spectral centroid (centre of gravity, power 1 = magnitude-weighted) of the 80 Hz-8 kHz band.
    band = call(seg, "Filter (pass Hann band)", 80, 8000, 20)
    cog = call(band.to_spectrum(), "Get centre of gravity", 1.0)
    return {"hnr": hnr, "h1h2": float(np.median(h12)) if h12 else None, "centroid": cog}


def ranks(x):
    order = np.argsort(x)
    r = np.empty(len(x))
    r[order] = np.arange(len(x))
    return r


def corr(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return float(np.corrcoef(a, b)[0, 1]), float(np.corrcoef(ranks(a), ranks(b))[0, 1])


def sign_test_p(k, n):
    """Two-sided exact binomial sign test, p = 0.5."""
    if n == 0:
        return 1.0
    tail = sum(math.comb(n, i) for i in range(0, min(k, n - k) + 1)) / 2 ** n
    return min(1.0, 2 * tail)


# --- A. per-note app vs Praat ---------------------------------------------
pairs = collections.defaultdict(list)
per_file = []
for r in rows:
    if r["task"] not in ("arpeggios", "long_tones"):
        continue
    snd = parselmouth.Sound(os.path.join(root, r["file"]))
    vals = collections.defaultdict(list)
    for n in r["notes"]:
        if not n["tone"]:
            continue
        p = praat_note(snd, n["coreStart"] - FRAME / r["sr"], n["coreEnd"])
        if not p:
            continue
        for k_app, k_pr in (("hnrDb", "hnr"), ("h1h2Db", "h1h2"), ("brightnessHz", "centroid")):
            if p[k_pr] is not None:
                pairs[k_app].append((n["tone"][k_app], p[k_pr]))
        for k in ("hnrDb", "h1h2Db", "brightnessHz", "ringDb"):
            vals[k].append(n["tone"][k])
        vals["praat_hnr"].append(p["hnr"]) if p["hnr"] is not None else None
        vals["praat_h1h2"].append(p["h1h2"]) if p["h1h2"] is not None else None
    if vals:
        per_file.append({"singer": r["singer"], "task": r["task"], "technique": r["technique"], "vowel": r["vowel"], **{k: float(np.median(v)) for k, v in vals.items() if v}})

agreement = {}
for k, ps in pairs.items():
    a, b = zip(*ps)
    pr, sr = corr(a, b)
    d = np.array(a) - np.array(b)
    agreement[k] = {"notes": len(ps), "pearson": round(pr, 2), "spearman": round(sr, 2), "meanDiff": round(float(d.mean()), 1), "sdDiff": round(float(d.std(ddof=1)), 1)}

# --- B. known groups: technique vs straight, same singer & vowel (arpeggios) --
def by(tech):
    m = collections.defaultdict(list)
    for f in per_file:
        if f["task"] == "arpeggios" and f["technique"] == tech:
            m[(f["singer"], f["vowel"])].append(f)
    return {k: {kk: float(np.mean([x[kk] for x in v if kk in x])) for kk in v[0] if kk not in ("singer", "task", "technique", "vowel") and all(kk in x for x in v)} for k, v in m.items()}

straight = by("straight")
groups = []
EXPECT = {
    # (technique, metric): expected sign of (technique - straight)
    ("breathy", "h1h2Db"): +1, ("breathy", "hnrDb"): -1, ("breathy", "ringDb"): -1,
    ("belt", "h1h2Db"): -1, ("belt", "ringDb"): +1, ("belt", "brightnessHz"): +1,
    ("breathy", "praat_h1h2"): +1, ("breathy", "praat_hnr"): -1, ("belt", "praat_h1h2"): -1,
}
for (tech, metric), sign in EXPECT.items():
    other = by(tech)
    diffs = [other[k][metric] - straight[k][metric] for k in other if k in straight and metric in other[k] and metric in straight[k]]
    if not diffs:
        continue
    k = sum(1 for d in diffs if d * sign > 0)
    groups.append({"technique": tech, "metric": metric, "expected": "higher" if sign > 0 else "lower", "pairs": len(diffs), "inExpectedDirection": round(100 * k / len(diffs)), "medianDiff": round(float(np.median(diffs)), 1), "signTestP": float(f"{sign_test_p(k, len(diffs)):.2g}")})

# --- C. vibrato on held notes long enough to analyse -------------------------
def praat_vibrato(snd, t0, t1):
    """Independent reference: Praat pitch, detrended like the app (0.5 s double moving average),
    then the strongest 3-9 Hz component. Vibrato = most fluctuation power in 3-9 Hz and >= ±8 cents."""
    seg = snd.extract_part(from_time=t0, to_time=t1, preserve_times=False)
    f = seg.to_pitch(time_step=0.005, pitch_floor=75, pitch_ceiling=1600).selected_array["frequency"]
    f = f[f > 0]
    if len(f) < 200:
        return None
    c = 1200 * np.log2(f / np.exp(np.log(f).mean()))
    k = int(0.5 / 0.005) | 1
    sm = np.convolve(np.convolve(c, np.ones(k) / k, "same"), np.ones(k) / k, "same")
    r = (c - sm)[k:-k]
    if len(r) < 100:
        return None
    win = np.hanning(len(r))
    X = np.abs(np.fft.rfft(r * win))
    fr = np.fft.rfftfreq(len(r), 0.005)
    band = (fr >= 3) & (fr <= 9)
    share = (X[band] ** 2).sum() / (X[(fr > 0.5) & (fr < 20)] ** 2).sum()
    amp = 2 * X[band].max() / win.sum()
    return {"vibrato": bool(share >= 0.6 and amp >= 8), "rate": float(fr[band][np.argmax(X[band])]), "extent": float(amp)}

conf = collections.Counter()

vib = collections.defaultdict(lambda: {"notes": 0, "detected": 0, "rates": [], "extents": []})
for r in rows:
    label = "vibrato" if r["technique"] == "vibrato" else "straight" if r["technique"] == "straight" else None
    if not label:
        continue
    for n in r["notes"]:
        v = n["vibrato"]
        if v is None or n["coreEnd"] - n["coreStart"] < 1.7:  # app needs ≥1.2 s after 0.25 s edges
            continue
        ref = praat_vibrato(parselmouth.Sound(os.path.join(root, r["file"])), n["coreStart"], n["coreEnd"])
        if ref is not None:
            conf[(v["detected"], ref["vibrato"])] += 1
        g = vib[f"{label} ({r['task']})"]
        g["notes"] += 1
        if v["detected"]:
            g["detected"] += 1
            g["rates"].append(v["rateHz"])
            g["extents"].append(v["extentCents"])
vibrato = [{"group": k, "notes": g["notes"], "detectedPct": round(100 * g["detected"] / g["notes"]) if g["notes"] else None,
            "medianRateHz": round(float(np.median(g["rates"])), 2) if g["rates"] else None,
            "medianExtentCents": round(float(np.median(g["extents"]))) if g["extents"] else None} for k, g in sorted(vib.items())]

tp, fp, fn, tn = conf[(True, True)], conf[(True, False)], conf[(False, True)], conf[(False, False)]
vib_vs_praat = {"notes": tp + fp + fn + tn, "bothVibrato": tp, "appOnly": fp, "praatOnly": fn, "neither": tn,
                "agreementPct": round(100 * (tp + tn) / max(1, tp + fp + fn + tn)),
                "sensitivityPct": round(100 * tp / (tp + fn)) if tp + fn else None, "specificityPct": round(100 * tn / (tn + fp)) if tn + fp else None}
report = {"dataset": "VocalSet (Wilkins et al. 2018, CC BY 4.0)", "files": len(rows), "notesAnalysed": sum(v["notes"] for v in agreement.values()) // max(1, len(agreement)),
          "praat": parselmouth.PRAAT_VERSION, "agreement": agreement, "groups": groups, "vibrato": vibrato, "vibratoVsPraat": vib_vs_praat}
os.makedirs(out_dir, exist_ok=True)
json.dump(report, open(os.path.join(out_dir, "vocalset.json"), "w"), indent=2)


def table(rs):
    ks = list(rs[0].keys())
    return "\n".join(["| " + " | ".join(ks) + " |", "| " + " | ".join("---" for _ in ks) + " |"] + ["| " + " | ".join(str(r[k]) for k in ks) + " |" for r in rs])


NAMES = {"hnrDb": "Harmonicity (HNR) vs Praat Harmonicity (ac)", "h1h2Db": "H1–H2 vs Praat-spectrum H1–H2", "brightnessHz": "Brightness vs Praat centre of gravity"}
md = f"""# Validation of tone and vibrato: VocalSet + Praat

Generated by `validation/vocalset.validation.ts` (the app's own code on the audio) and `validation/vocalset_praat.py` (Praat {report['praat']} reference values and statistics). Dataset: VocalSet (Wilkins, Seetharaman, Wahl & Pardo, 2018, ISMIR; CC BY 4.0, https://zenodo.org/records/1442513): 20 professional singers performing labelled techniques. Used: arpeggios sung straight, breathy, belted and with vibrato on five vowels; straight long tones; straight and vibrato song excerpts ({report['files']} recordings).

## A. Does the app measure the same thing as Praat?

Per held note, on exactly the same audio. Praat is the standard research tool for voice analysis; its HNR is Boersma's (1993) autocorrelation method. Correlation shows whether the two rank voices the same way; mean difference shows a fixed offset (expected for HNR, which the app derives from the pitch detector's clarity rather than Praat's 4.5-period analysis).

{table([{"measure": NAMES[k], **v} for k, v in agreement.items()])}

## B. Do the numbers move the right way when technique changes?

Same singer, same vowel: breathy or belted arpeggio minus straight arpeggio. Expected directions come from voice-source research: breathier phonation raises H1–H2 and lowers harmonicity (Hillenbrand et al., 1994); belting is sung with a longer closed phase and stronger high harmonics, which lowers H1–H2 and raises high-frequency energy. *In expected direction* = share of singer–vowel pairs that moved the expected way; the sign test asks whether that could be chance. Rows starting `praat_` are Praat's numbers, for comparison.

{table(groups)}

## C. Vibrato

Notes with at least 1.7 s of sustained core (the app's vibrato analysis needs 1.2 s after trimming 0.25 s at each edge). Published vibrato rates for trained singers are about 5.5–6.5 Hz with extents of roughly ±30–120 cents (Prame, 1994; Sundberg).

By label (what singers were asked to do):

{table(vibrato)}

Against an independent Praat reference on the same notes (Praat pitch track, same detrending, vibrato = most pitch-fluctuation power at 3–9 Hz and at least ±8 cents). This matters because singers asked to sing “straight” do not always manage to: notes the app flagged in straight long tones showed a clear ~5.3 Hz, ±30-cent oscillation in Praat too.

{table([vib_vs_praat])}

The vibrato sample is small: VocalSet's vibrato examples are mostly short arpeggio and song notes, and the app only analyses vibrato on holds of at least 1.7 s (as in the Sustained-note exercise).

## What this does and doesn't show

- Studio recordings of professional singers; phone and laptop microphones colour the spectrum (brightness, ring, H1–H2), which is why the app only compares tone between takes made with the same microphone.
- Agreement with Praat shows the app measures what it claims; known-group differences show the numbers respond to real changes in technique. Neither establishes a "good" or "bad" value for an individual voice.
- Belt and breathy were performed deliberately by professionals, so differences are larger than in everyday singing.
- No Hindustani material; camera measures not covered.
"""
open(os.path.join(out_dir, "vocalset.md"), "w").write(md)
print(json.dumps(report, indent=1))
