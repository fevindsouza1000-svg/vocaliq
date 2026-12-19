/**
 * VocalIQ capture worklet: forwards mono microphone samples to the main
 * thread in fixed-size chunks (default 512 samples ≈ 10.7 ms at 48 kHz).
 * Runs on the audio thread, so timing is sample-accurate and independent of
 * screen refresh. Outputs silence.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.size = (options && options.processorOptions && options.processorOptions.chunkSize) || 512;
    this.buf = new Float32Array(this.size);
    this.n = 0;
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let i = 0;
      while (i < ch.length) {
        const take = Math.min(ch.length - i, this.size - this.n);
        this.buf.set(ch.subarray(i, i + take), this.n);
        this.n += take;
        i += take;
        if (this.n === this.size) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.buf = new Float32Array(this.size);
          this.n = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor("vocaliq-capture", CaptureProcessor);
