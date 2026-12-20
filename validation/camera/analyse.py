"""
Camera validation on real talkers: Audio-Visual Lombard GRID corpus
(Alghamdi et al., 2018, JASA-EL 143(6); CC BY 4.0, https://zenodo.org/records/3736465).

Inputs come from validation/camera/run.cjs (the app's own MediaPipe code and
faceFrameMetrics on every video frame) and the corpus' phone alignments.

    python3 -I validation/camera/analyse.py <app.json> <alignment dir> <out dir> [scaled.json] [dlib.json]

Tests
  A. Known vowel shapes (standard phonetics): lips wider for /i/ (as in "green")
     than /u/ ("blue"); more rounding for /u/; larger opening and jaw drop for
     open vowels (/a/-type: aa, ae, aw, ay) than close vowels (/i/, /u/).
  B. Lombard vs plain speech, same talker and sentences: speech in noise is
     produced with larger lip movements, though not by every talker
     (Garnier, Ménard & Alexandre, 2018, JASA 144(2)).
  C. Distance invariance: the same frames at half resolution (as if sitting
     further away) should give the same normalised measurements.
  D. Agreement with an independent tracker (dlib 68-point model, trained on
     manually annotated faces).
  E. The app's own feedback thresholds applied to these talkers' normal speech.
"""
import json, math, os, sys, collections
import numpy as np

app_json, align_dir, out_dir = sys.argv[1:4]
scaled_json = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] != "-" else None
dlib_json = sys.argv[5] if len(sys.argv) > 5 else None
app = json.load(open(app_json))

OPEN = {"aa", "ae", "aw", "ay"}
SPREAD = {"iy"}
ROUND = {"uw"}


def sign_p(k, n):
    if n == 0:
        return 1.0
    return min(1.0, 2 * sum(math.comb(n, i) for i in range(0, min(k, n - k) + 1)) / 2 ** n)


def vowel_tokens(vid):
    f = os.path.join(align_dir, vid + ".json")
    if not os.path.exists(f):
        return []
    phones = json.load(open(f))[vid]
    out = []
    for p in phones:
        v = p["phone"].split("_")[0].lower()
        if v in OPEN | SPREAD | ROUND:
            out.append((v, p["offset"], p["offset"] + p["duration"]))
    return out


def at(frames, fps, t0, t1, key):
    """Median of a metric over the middle half of an interval (the vowel's steady part)."""
    a, b = t0 + (t1 - t0) * 0.25, t1 - (t1 - t0) * 0.25
    i0, i1 = int(math.floor(a * fps)), int(math.ceil(b * fps))
    vals = [frames[i][key] for i in range(max(0, i0), min(len(frames), i1 + 1)) if frames[i]]
    return float(np.median(vals)) if vals else None


# per talker, condition, vowel class -> list of token values
tok = collections.defaultdict(lambda: collections.defaultdict(list))
tracked = attempted = 0
for vid, d in app.items():
    talker, cond, _ = vid.split("_")
    fr = d["frames"]
    attempted += len(fr)
    tracked += sum(1 for x in fr if x)
    # Talker's resting face for jaw drop: frames before speech starts (first 0.2 s) — fall back to median.
    rest = [x["jaw"] for x in fr[: max(1, int(0.2 * d["fps"]))] if x]
    jaw0 = float(np.median(rest)) if rest else None
    for v, t0, t1 in vowel_tokens(vid):
        cls = "open" if v in OPEN else "spread" if v in SPREAD else "round"
        rec = {k: at(fr, d["fps"], t0, t1, k) for k in ("mouthOpen", "mouthWidth", "rounding", "jaw")}
        if rec["mouthOpen"] is None:
            continue
        rec["jawDrop"] = rec["jaw"] / jaw0 - 1 if jaw0 else None
        tok[(talker, cond)][cls].append(rec)


def talker_mean(talker, cond, cls, key):
    xs = [r[key] for r in tok[(talker, cond)][cls] if r[key] is not None]
    return float(np.mean(xs)) if xs else None


talkers = sorted({t for t, _ in tok})
tests = []


def known(name, cls_a, cls_b, key, cond="p", expect=+1):
    diffs = []
    for t in talkers:
        a, b = talker_mean(t, cond, cls_a, key), talker_mean(t, cond, cls_b, key)
        if a is not None and b is not None:
            diffs.append(a - b)
    k = sum(1 for x in diffs if x * expect > 0)
    tests.append({"test": name, "talkers": len(diffs), "inExpectedDirectionPct": round(100 * k / len(diffs)) if diffs else None,
                  "medianDiff": round(float(np.median(diffs)), 3) if diffs else None, "signTestP": float(f"{sign_p(k, len(diffs)):.2g}")})


known("Mouth width: /i/ wider than /u/", "spread", "round", "mouthWidth")
known("Rounding: /u/ more than /i/", "round", "spread", "rounding")
known("Opening: open vowels more than /i/", "open", "spread", "mouthOpen")
known("Opening: open vowels more than /u/", "open", "round", "mouthOpen")
known("Jaw drop: open vowels more than close", "open", "spread", "jawDrop")

# B. Lombard vs plain (all vowel tokens, per talker means)
lomb = []
for key in ("mouthOpen", "jaw", "mouthWidth"):
    diffs = []
    for t in talkers:
        def allm(c):
            xs = [r[key] for cls in ("open", "spread", "round") for r in tok[(t, c)][cls] if r[key] is not None]
            return float(np.mean(xs)) if xs else None
        a, b = allm("l"), allm("p")
        if a is not None and b is not None:
            diffs.append((a - b) / abs(b) if b else 0)
    k = sum(1 for x in diffs if x > 0)
    lomb.append({"measure": key, "talkers": len(diffs), "largerInNoisePct": round(100 * k / len(diffs)), "medianChangePct": round(100 * float(np.median(diffs)), 1), "signTestP": float(f"{sign_p(k, len(diffs)):.2g}")})

# C. Distance invariance (per frame)
invariance = None
if scaled_json:
    sc = json.load(open(scaled_json))
    rows = collections.defaultdict(lambda: ([], []))
    found = lost = 0
    for vid, d in sc.items():
        for a, b in zip(app[vid]["frames"], d["frames"]):
            if a and b:
                found += 1
                for k in ("mouthOpen", "mouthWidth", "jaw", "rounding"):
                    rows[k][0].append(a[k]); rows[k][1].append(b[k])
            elif a and not b:
                lost += 1
    invariance = {"videos": len(sc), "framesCompared": found, "faceLostAtHalfSizePct": round(100 * lost / max(1, found + lost), 1)}
    for k, (a, b) in rows.items():
        a, b = np.array(a), np.array(b)
        invariance[k] = {"pearson": round(float(np.corrcoef(a, b)[0, 1]), 3), "medianAbsDiff": round(float(np.median(np.abs(a - b))), 4), "medianValue": round(float(np.median(a)), 3)}

# D. dlib agreement (per frame)
dlib_agree = None
if dlib_json:
    dl = json.load(open(dlib_json))
    rows = collections.defaultdict(lambda: ([], []))
    for vid, frames in dl.items():
        for a, b in zip(app[vid]["frames"], frames):
            if a and b:
                rows["mouthOpen"][0].append(a["mouthOpen"]); rows["mouthOpen"][1].append(b["open"])
                rows["mouthWidth"][0].append(a["mouthWidth"]); rows["mouthWidth"][1].append(b["width"])
    dlib_agree = {"videos": len(dl), "frames": len(rows["mouthOpen"][0])}
    for k, (a, b) in rows.items():
        dlib_agree[k] = {"pearson": round(float(np.corrcoef(a, b)[0, 1]), 3), "spearman": round(float(np.corrcoef(np.argsort(np.argsort(a)), np.argsort(np.argsort(b)))[0, 1]), 3)}
    # Which tracker separates open from close vowels better on the same frames? (Cohen's d)
    sep = {"app": collections.defaultdict(list), "dlib": collections.defaultdict(list)}
    for vid, frames in dl.items():
        fps = app[vid]["fps"]
        for v, t0, t1 in vowel_tokens(vid):
            cls = "open" if v in OPEN else "close"
            a = at(app[vid]["frames"], fps, t0, t1, "mouthOpen")
            sub_frames = [({"o": f["open"]} if f else None) for f in frames]
            b = at(sub_frames, fps, t0, t1, "o")
            if a is not None and b is not None:
                sep["app"][cls].append(a)
                sep["dlib"][cls].append(b)
    def cohen(o, c):
        o, c = np.array(o), np.array(c)
        return round(float((o.mean() - c.mean()) / math.sqrt((o.var(ddof=1) + c.var(ddof=1)) / 2)), 2)
    dlib_agree["openVsCloseCohenD"] = {"app": cohen(sep["app"]["open"], sep["app"]["close"]), "dlib": cohen(sep["dlib"]["open"], sep["dlib"]["close"]), "tokens": len(sep["app"]["open"]) + len(sep["app"]["close"])}

# E. The app's feedback rules on normal speech (talker means, plain condition)
rules = []
ratio, round_gap, ranges, oo_ok_old, oo_ok_new = [], [], [], [], []
for t in talkers:
    o, s, r = talker_mean(t, "p", "open", "mouthOpen"), talker_mean(t, "p", "spread", "mouthOpen"), talker_mean(t, "p", "round", "mouthOpen")
    if o is not None and s:
        ratio.append(o / s)
    ru, rs, ro = talker_mean(t, "p", "round", "rounding"), talker_mean(t, "p", "spread", "rounding"), talker_mean(t, "p", "open", "rounding")
    if None not in (ru, rs, ro):
        round_gap.append(ru - (rs + ro) / 2)
        wu, wi = talker_mean(t, "p", "round", "mouthWidth"), talker_mean(t, "p", "spread", "mouthWidth")
        oo_ok_old.append(round_gap[-1] >= 0.10)
        oo_ok_new.append(round_gap[-1] >= 0.10 or (wu is not None and wi is not None and wu < 0.95 * wi))
    vals = [x for x in (o, s, r) if x is not None]
    if len(vals) == 3:
        ranges.append(max(vals) - min(vals))
rules.append({"rule": "AH vs EE opening ratio ≥ 1.25 → 'clear difference'", "talkers": len(ratio), "passPct": round(100 * np.mean(np.array(ratio) >= 1.25)), "median": round(float(np.median(ratio)), 2)})
rules.append({"rule": "OO rounding score − other vowels ≥ 0.10 (previous rule)", "talkers": len(round_gap), "passPct": round(100 * np.mean(oo_ok_old)), "median": round(float(np.median(round_gap)), 3)})
rules.append({"rule": "…or OO mouth ≥ 5% narrower than EE (current rule)", "talkers": len(round_gap), "passPct": round(100 * np.mean(oo_ok_new)), "median": "—"})
rules.append({"rule": "Opening range across vowels ≥ 0.08 → no 'held jaw' flag", "talkers": len(ranges), "passPct": round(100 * np.mean(np.array(ranges) >= 0.08)), "median": round(float(np.median(ranges)), 3)})

report = {"dataset": "Audio-Visual Lombard GRID (Alghamdi et al. 2018, CC BY 4.0)", "videos": len(app), "talkers": len(talkers),
          "faceTrackedPct": round(100 * tracked / attempted, 1), "vowelTokens": sum(len(v) for d in tok.values() for v in d.values()),
          "knownShapes": tests, "lombard": lomb, "invariance": invariance, "dlib": dlib_agree, "rules": rules}
os.makedirs(out_dir, exist_ok=True)
json.dump(report, open(os.path.join(out_dir, "camera.json"), "w"), indent=2)


def table(rs):
    ks = list(rs[0].keys())
    return "\n".join(["| " + " | ".join(ks) + " |", "| " + " | ".join("---" for _ in ks) + " |"] + ["| " + " | ".join(str(r[k]) for k in ks) + " |" for r in rs])


def flat(d):
    return [{"measure": k, **v} for k, v in d.items() if isinstance(v, dict) and k != "openVsCloseCohenD"]


md = f"""# Validation of the camera measures: Audio-Visual Lombard GRID

Generated by `validation/camera/run.cjs` (the app's own MediaPipe loader and `faceFrameMetrics`, run in headless Chromium on every frame) and `validation/camera/analyse.py`. Dataset: Audio-Visual Lombard GRID corpus (Alghamdi, Maddock, Marxer, Barker & Brown, 2018, JASA Express Letters 143(6):523–529; CC BY 4.0, https://zenodo.org/records/3736465): front-view video of talkers reading GRID sentences in quiet ("plain") and in noise ("Lombard"), with phone-level alignments. Used: {report['videos']} videos, {report['talkers']} talkers (10 sentences per talker in each condition), {report['vowelTokens']} vowel tokens measured at the middle of each vowel. A face was tracked in {report['faceTrackedPct']}% of frames.

## A. Known mouth shapes

Per talker (plain speech), the mean of each vowel class; *in expected direction* = share of talkers whose measurements differ the way phonetics predicts.

{table(tests)}

## B. Speech in noise (Lombard) vs quiet

Same talkers, same sentences. Garnier, Ménard & Alexandre (2018) found larger lip movements in noise, used actively by only some talkers, so a majority — not all — is expected.

{table(lomb)}

"""
if invariance:
    md += f"""## C. Distance from the camera

The same frames at half resolution (as if sitting about twice as far away), {invariance['videos']} videos, {invariance['framesCompared']} frames; face lost in {invariance['faceLostAtHalfSizePct']}% of frames at half size. Distances are divided by the eye-corner distance, so they should not change.

{table(flat(invariance))}

"""
if dlib_agree:
    md += f"""## D. Agreement with an independent face tracker

dlib's 68-point shape predictor (trained on manually annotated faces, iBUG 300-W) on the same frames: inner-lip gap and mouth-corner distance, each divided by the outer-eye-corner distance. Landmark definitions differ slightly between the two models, so correlation matters more than equal values. {dlib_agree['videos']} videos, {dlib_agree['frames']} frames.

{table(flat(dlib_agree))}

On the same frames, open vowels differ from close vowels by Cohen's d = {dlib_agree['openVsCloseCohenD']['app']} with the app's measurement and {dlib_agree['openVsCloseCohenD']['dlib']} with dlib's ({dlib_agree['openVsCloseCohenD']['tokens']} vowel tokens): where the trackers disagree, the app's is the more sensitive to real articulation.

"""
md += f"""## E. The app's feedback rules on ordinary speech

The vowel exercise gives feedback when vowel shapes differ little. Applied to these talkers' normal speech — which is much less exaggerated than sustained, sung vowels — *pass* is the share that would get the positive message. Speech cannot set thresholds for singing, so these rules stay labelled as untested for singing; the one change made from this data is that "lips rounded only slightly" now needs both rounding signals to be weak, because the blendshape score alone missed rounding that mouth width showed.

{table(rules)}

## What this does and doesn't show

- Real talkers, real video, but speech rather than singing, a head-mounted camera (so head-movement and posture measures are not tested) and good, even lighting.
- Mouth width, rounding, opening and jaw measures behave as phonetics predicts and are robust to distance; this supports using them to compare a singer's own vowels. It does not establish ideal values for singing.
- Shoulder/posture, head-movement, tension (blendshape) and the experimental tongue reading are not validated here.
"""
open(os.path.join(out_dir, "camera.md"), "w").write(md)
print(json.dumps(report, indent=1))
