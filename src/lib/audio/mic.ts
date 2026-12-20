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
  /** Samples per chunk delivered by the capture worklet (= analysis hop). */
  chunkSize?: number;
}

export const CAPTURE_WORKLET_URL = "/worklets/capture-processor.js";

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
  readonly chunkSize: number;
  private worklet: AudioWorkletNode;
  private sink: GainNode;
  private chunkListeners = new Set<(chunk: Float32Array) => void>();
  private buf: Float32Array<ArrayBuffer>;
  private stopped = false;

  private constructor(stream: MediaStream, context: AudioContext, fftSize: number, chunkSize: number) {
    this.stream = stream;
    this.context = context;
    this.chunkSize = chunkSize;
    this.source = context.createMediaStreamSource(stream);
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = fftSize;
    this.analyser.smoothingTimeConstant = 0;
    this.source.connect(this.analyser);
    // Sample-accurate capture on the audio thread. The worklet outputs silence
    // into a zero-gain sink (some browsers only process nodes that reach the
    // destination) — the microphone is never played back through the speakers.
    this.worklet = new AudioWorkletNode(context, "vocaliq-capture", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: { chunkSize },
    });
    this.sink = context.createGain();
    this.sink.gain.value = 0;
    this.source.connect(this.worklet);
    this.worklet.connect(this.sink).connect(context.destination);
    this.worklet.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (!this.stopped) this.chunkListeners.forEach((l) => l(e.data));
    };
    this.buf = new Float32Array(fftSize);
  }

  /** Subscribe to raw mono sample chunks (length = chunkSize) from the capture worklet. */
  onChunk(fn: (chunk: Float32Array) => void): () => void {
    this.chunkListeners.add(fn);
    return () => this.chunkListeners.delete(fn);
  }

  static async start(opts: MicSessionOptions = {}): Promise<MicSession> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new MicPermissionError("This browser does not support microphone access (a secure https context is required).", "unsupported");
    }
    // Create and resume the AudioContext synchronously, inside the user's tap.
    // Safari (iOS/macOS) only lets audio start from a user gesture; awaiting
    // permission first would lose the gesture and leave the engine silent.
    const context = new AudioContext({ latencyHint: "interactive" });
    const resuming = context.state === "suspended" ? context.resume().catch(() => {}) : Promise.resolve();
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
      void context.close();
      throw toMicError(e);
    }
    try {
      await resuming;
      if (!context.audioWorklet) throw new Error("AudioWorklet unsupported");
      await context.audioWorklet.addModule(CAPTURE_WORKLET_URL);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      await context.close();
      throw new MicPermissionError("This browser can't run VocalIQ's audio engine (AudioWorklet). Please use a current version of Chrome, Edge, Firefox or Safari.", "unsupported");
    }
    // Build the graph. Firefox refuses streams whose sample rate differs from the
    // context's: rebuild the context at the track's rate and retry once.
    let session: MicSession;
    try {
      session = new MicSession(stream, context, opts.fftSize ?? 2048, opts.chunkSize ?? 512);
    } catch {
      await context.close();
      const rate = stream.getAudioTracks()[0]?.getSettings().sampleRate;
      try {
        const ctx2 = new AudioContext(rate ? { latencyHint: "interactive", sampleRate: rate } : { latencyHint: "interactive" });
        if (ctx2.state === "suspended") await ctx2.resume().catch(() => {});
        await ctx2.audioWorklet.addModule(CAPTURE_WORKLET_URL);
        session = new MicSession(stream, ctx2, opts.fftSize ?? 2048, opts.chunkSize ?? 512);
      } catch {
        stream.getTracks().forEach((t) => t.stop());
        throw new MicPermissionError("Your microphone couldn't be connected to the audio engine in this browser. Try Chrome or Edge, or a different microphone.", "unknown");
      }
    }
    session.watchSuspended();
    return session;
  }

  /** If the browser still holds audio suspended, resume on the next tap anywhere. */
  private watchSuspended(): void {
    const context = this.context;
    if (context.state === "suspended") {
      const wake = () => {
        void context.resume();
        if (context.state !== "suspended") window.removeEventListener("pointerdown", wake);
      };
      window.addEventListener("pointerdown", wake);
    }
  }

  /** True while the browser is holding audio processing (needs a tap to resume). */
  get suspended(): boolean {
    return this.context.state === "suspended";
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
    this.chunkListeners.clear();
    this.worklet.port.onmessage = null;
    this.stream.getTracks().forEach((t) => t.stop());
    this.source.disconnect();
    this.worklet.disconnect();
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
