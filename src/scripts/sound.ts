const SAVED = 'sound';

export class Sound {
  private wanted = true;
  private audio: AudioContext | undefined;
  private master: GainNode | undefined;
  private readonly last = new Map<string, number>();

  constructor(private readonly onChange: (audible: boolean) => void) {
    try {
      this.wanted = localStorage.getItem(SAVED) !== 'off';
    } catch {}
  }

  get audible() {
    return this.wanted && this.audio?.state === 'running';
  }

  unlock() {
    if (!this.audio) {
      this.audio = new AudioContext();
      this.master = this.audio.createGain();
      this.master.connect(this.audio.destination);
      this.audio.addEventListener('statechange', () => this.onChange(this.audible));
      this.setVolume();
    }
    if (this.audio.state !== 'running') void this.audio.resume();
  }

  /** Muting turns the volume down. Suspending the audio instead makes it slow to come back. */
  toggle() {
    this.wanted = !this.audible;
    if (this.wanted) this.unlock();
    this.setVolume();
    this.onChange(this.audible);
    try {
      localStorage.setItem(SAVED, this.wanted ? 'on' : 'off');
    } catch {}
  }

  play(name: string, volume: number, make: (audio: AudioContext, output: AudioNode) => void) {
    if (!this.wanted || !this.audio || !this.master) return;
    const now = this.audio.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.06) return;
    this.last.set(name, now);
    const output = this.audio.createGain();
    output.gain.value = volume;
    output.connect(this.master);
    make(this.audio, output);
  }

  private setVolume() {
    if (this.audio) this.master?.gain.setValueAtTime(this.wanted ? 1 : 0, this.audio.currentTime);
  }
}
