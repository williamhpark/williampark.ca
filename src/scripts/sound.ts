/** The one place sound is switched on or off. Every scene plays through it. */
export class Sound {
  on = true;
  private audio: AudioContext | undefined;
  private master: GainNode | undefined;
  private readonly last = new Map<string, number>();

  /** Browsers only allow sound after a click, tap, or key press, so call this from one. */
  unlock() {
    if (!this.audio) {
      this.audio = new AudioContext();
      this.master = this.audio.createGain();
      this.master.connect(this.audio.destination);
      this.setVolume();
    }
    if (this.audio.state !== 'running') void this.audio.resume();
  }

  /** Muting turns the volume down. Suspending the audio instead makes it slow to come back. */
  toggle() {
    this.on = !this.on;
    this.setVolume();
    return this.on;
  }

  /** Plays something, unless sound is off or the same thing has only just played. */
  play(name: string, volume: number, make: (audio: AudioContext, output: AudioNode) => void) {
    if (!this.on || !this.audio || !this.master) return;
    const now = this.audio.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.06) return;
    this.last.set(name, now);
    const output = this.audio.createGain();
    output.gain.value = volume;
    output.connect(this.master);
    make(this.audio, output);
  }

  private setVolume() {
    if (this.audio) this.master?.gain.setValueAtTime(this.on ? 1 : 0, this.audio.currentTime);
  }
}
