"""
Independent reference for validation/camera/analyse.py: dlib's 68-point shape
predictor (trained on manually annotated faces, iBUG 300-W) on the same video
frames. Outputs per frame the inner-lip gap and mouth-corner distance, each
divided by the outer-eye-corner distance (the app's normalisation).

    pip install dlib-bin numpy
    python3 -I validation/camera/dlib_ref.py <videoDir> <shape_predictor_68_face_landmarks.dat> <out.json> [limit]

The model file is in https://github.com/davisking/dlib-models (validation use only;
the iBUG 300-W annotations are licensed for non-commercial research).
"""
import json, os, subprocess, sys
import numpy as np
import dlib

video_dir, model, out = sys.argv[1:4]
limit = int(sys.argv[4]) if len(sys.argv) > 4 else None
detector = dlib.get_frontal_face_detector()
predictor = dlib.shape_predictor(model)


def frames(path):
    w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path]).decode().strip().split(","))
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


res = {}
videos = sorted(f for f in os.listdir(video_dir) if f.endswith(".mov"))[:: int(os.environ.get("STRIDE", "1"))][: limit or None]
for k, v in enumerate(videos):
    out_frames, box = [], None
    for img in frames(os.path.join(video_dir, v)):
        dets = detector(img, 0)
        if len(dets):
            box = max(dets, key=lambda r: r.width() * r.height())
        if box is None:
            out_frames.append(None)
            continue
        s = predictor(img, box)
        p = np.array([[s.part(i).x, s.part(i).y] for i in range(68)], float)
        io = np.linalg.norm(p[36] - p[45])
        out_frames.append({"open": float(np.linalg.norm(p[62] - p[66]) / io), "width": float(np.linalg.norm(p[48] - p[54]) / io)})
    res[v[:-4]] = out_frames
    if k % 20 == 0:
        print(f"{k + 1}/{len(videos)}", flush=True)
json.dump(res, open(out, "w"))
print("wrote", len(res))
