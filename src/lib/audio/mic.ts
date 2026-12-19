/**
 * Microphone session: owns the MediaStream + AudioContext graph.
 *
 * Privacy contract:
 *  - Only created from an explicit user gesture (Start button).
 *  - Audio is analysed in-memory in the browser; nothing is recorded or
 *    uploaded by this class.
 *  - stop() releases the hardware (browser recording indicator turns off).
 */

export interface MicSessionOptions {
  deviceId?: string;
  fftSize?: number;
}

export class MicPermissionError extends Error {
  constructor(
    message: string,
    readonly reason: "denied" | "not-found" | "unsupported" | "in-use" | "unknown",
  ) {
    super(message);
  }
}

export class MicSession {
  readonly stream: MediaStream;
  readonly context: AudioContext;
  readonly analyser: AnalyserNode;
  readonly source: MediaStreamAudioSourceNode;
  private buf: Float32Array<ArrayBuffer>;
  private stopped = false;

  private constructor(stream: MediaStream, context: AudioContext, fftSize: number) {
    this.stream = stream;
    this.context = context;
    this.source = context.createMediaStreamSource(stream);
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = fftSize;
    this.analyser.smoothingTimeConstant = 0;
    this.source.connect(this.analyser); // NOT connected to destination: no monitoring/feedback
    this.buf = new Float32Array(fftSize);
  }

  static async start(opts: MicSessionOptions = {}): Promise<MicSession> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new MicPermissionError("This browser does not support microphone access (a secure https context is required).", "unsupported");
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: opts.deviceId ? { exact: opts.deviceId } : undefined,
          // Voice-call processing distorts pitch & dynamics measurements.
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });
    } catch (e) {
      throw toMicError(e);
    }
    const context = new AudioContext({ latencyHint: "interactive" });
    if (context.state === "suspended") await context.resume();
    return new MicSession(stream, context, opts.fftSize ?? 2048);
  }

  get sampleRate(): number {
    return this.context.sampleRate;
  }

  get deviceLabel(): string {
    return this.stream.getAudioTracks()[0]?.label ?? "Microphone";
  }

  /** Latest time-domain frame (length = fftSize). The returned buffer is reused. */
  readFrame(): Float32Array<ArrayBuffer> {
    this.analyser.getFloatTimeDomainData(this.buf);
    return this.buf;
  }

  get active(): boolean {
    return !this.stopped;
  }

  async stop(): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;
    this.stream.getTracks().forEach((t) => t.stop());
    this.source.disconnect();
    if (this.context.state !== "closed") await this.context.close();
  }
}

function toMicError(e: unknown): MicPermissionError {
  const name = (e as DOMException)?.name;
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return new MicPermissionError("Microphone permission was denied. You can allow it from your browser's site settings.", "denied");
    case "NotFoundError":
    case "OverconstrainedError":
      return new MicPermissionError("No microphone was found. Connect one and try again.", "not-found");
    case "NotReadableError":
      return new MicPermissionError("The microphone is in use by another application.", "in-use");
    default:
      return new MicPermissionError("Could not start the microphone.", "unknown");
  }
}
