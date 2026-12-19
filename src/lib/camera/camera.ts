/**
 * Camera session. Only created after the user explicitly starts the visual
 * check. Frames stay in the browser; nothing is recorded or uploaded.
 * Face/pose landmark analysis (MediaPipe) attaches to this in Phase 3.
 */

export class CameraPermissionError extends Error {
  constructor(
    message: string,
    readonly reason: "denied" | "not-found" | "unsupported" | "in-use" | "unknown",
  ) {
    super(message);
  }
}

export class CameraSession {
  private stopped = false;
  private constructor(readonly stream: MediaStream) {}

  static async start(): Promise<CameraSession> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new CameraPermissionError("This browser does not support camera access (a secure https context is required).", "unsupported");
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      return new CameraSession(stream);
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError")
        throw new CameraPermissionError("Camera permission was denied. You can allow it from your browser's site settings.", "denied");
      if (name === "NotFoundError" || name === "OverconstrainedError")
        throw new CameraPermissionError("No camera was found.", "not-found");
      if (name === "NotReadableError") throw new CameraPermissionError("The camera is in use by another application.", "in-use");
      throw new CameraPermissionError("Could not start the camera.", "unknown");
    }
  }

  get settings(): MediaTrackSettings | undefined {
    return this.stream.getVideoTracks()[0]?.getSettings();
  }

  get active(): boolean {
    return !this.stopped;
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.stream.getTracks().forEach((t) => t.stop());
  }
}
