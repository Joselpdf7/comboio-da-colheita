export class FarmAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextNote = 0;
  private active = false;
  enabled = true;

  async unlock(): Promise<void> {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.enabled ? 0.28 : 0;
        const compressor = this.context.createDynamicsCompressor();
        this.master.connect(compressor);
        compressor.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') await this.context.resume();
    } catch {
      this.enabled = false;
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(enabled ? 0.28 : 0, this.context.currentTime, 0.04);
    }
  }

  play(): void {
    this.active = true;
    if (this.timer || !this.context) return;
    this.nextNote = this.context.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 80);
  }

  pause(): void {
    this.active = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private pluck(frequency: number, at: number, duration: number, volume: number, type: OscillatorType = 'triangle'): void {
    if (!this.context || !this.master) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    oscillator.connect(gain); gain.connect(this.master);
    oscillator.start(at); oscillator.stop(at + duration + 0.02);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  private schedule(): void {
    if (!this.context || !this.active) return;
    const melody = [0, 7, 12, 16, 14, 12, 7, 4, 5, 9, 12, 16, 17, 16, 12, 9, 0, 7, 12, 19, 16, 14, 12, 7, 7, 11, 14, 17, 16, 14, 11, 7];
    const roots = [130.81, 174.61, 130.81, 196];
    // Schedule short plucked notes ahead to keep timing independent of frame rate.
    if (this.nextNote < this.context.currentTime) this.nextNote = this.context.currentTime + 0.03;
    while (this.nextNote < this.context.currentTime + 0.16) {
      const note = melody[this.step % melody.length];
      const frequency = 261.63 * 2 ** (note / 12);
      this.pluck(frequency, this.nextNote, 0.36, this.step % 2 ? 0.065 : 0.105);
      this.pluck(frequency * 2.004, this.nextNote, 0.19, 0.018, 'sine');
      if (this.step % 4 === 0) this.pluck(roots[Math.floor(this.step / 8) % 4], this.nextNote, 0.5, 0.16, 'sine');
      this.step++;
      this.nextNote += 60 / 95 / 2;
    }
  }

  harvest(grew: boolean): void {
    if (!this.context || !this.active) return;
    this.pluck(grew ? 783.99 : 523.25, this.context.currentTime, grew ? 0.2 : 0.06, grew ? 0.13 : 0.035, 'sine');
  }

  delivery(): void {
    if (!this.context) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.pluck(n, this.context!.currentTime + i * 0.085, 0.38, 0.16));
  }

  end(): void {
    if (!this.context) return;
    [392, 329.63, 261.63].forEach((n, i) => this.pluck(n, this.context!.currentTime + i * 0.12, 0.4, 0.12));
    this.pause();
  }
}
