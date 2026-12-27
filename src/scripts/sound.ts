const MUTED = 'muted';
const AWAKE_FOR = 120;

export class Sound {
  on = true;
  private unlocked = false;
  private hum: ConstantSourceNode | undefined;
  private readonly audio = new AudioContext();
  private readonly master = this.audio.createGain();
  private readonly last = new Map<string, number>();

  constructor() {
    try {
      this.on = !sessionStorage.getItem(MUTED);
    } catch {}
    this.master.connect(this.audio.destination);
    this.setVolume();
    this.keepAwake();
  }

  unlock() {
    this.unlocked = true;
    if (this.audio.state !== 'running') void this.audio.resume();
    this.keepAwake();
  }

  toggle() {
    this.on = !this.on;
    this.setVolume();
    try {
      if (this.on) sessionStorage.removeItem(MUTED);
      else sessionStorage.setItem(MUTED, 'yes');
    } catch {}
    return this.on;
  }

  play(name: string, volume: number, make: (audio: AudioContext, output: AudioNode) => void) {
    if (!this.on || !(this.unlocked || this.audio.state === 'running')) return;
    const now = this.audio.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.06) return;
    this.last.set(name, now);
    const output = this.audio.createGain();
    output.gain.value = volume;
    output.connect(this.master);
    make(this.audio, output);
  }

  // Browsers switch the speakers off after about 30 silent seconds, and are slow to switch them
  // back on. A signal too quiet to hear prevents that, but only for a while, to save battery.
  private keepAwake() {
    this.hum?.stop();
    this.hum = new ConstantSourceNode(this.audio, { offset: 0.00001 });
    this.hum.connect(this.audio.destination);
    this.hum.start();
    this.hum.stop(this.audio.currentTime + AWAKE_FOR);
  }

  private setVolume() {
    this.master.gain.setValueAtTime(this.on ? 1 : 0, this.audio.currentTime);
  }
}
