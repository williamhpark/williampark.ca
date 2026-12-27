import type { Sound } from './sound';

/** Standard tuning, high E to low E. */
const TUNING = [329.63, 246.94, 196, 146.83, 110, 82.41];

/** Karplus-Strong: a burst of noise, repeatedly averaged, sounds like a plucked string. */
export function pluck(sound: Sound, string: number) {
  const frequency = TUNING[string];
  if (!frequency) return;
  sound.play(`string ${string}`, 0.14, (audio, output) => {
    const period = Math.round(audio.sampleRate / frequency);
    const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 2.2), audio.sampleRate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) {
      wave[i] =
        i <= period ? Math.random() * 2 - 1 : 0.4985 * (wave[i - period]! + wave[i - period - 1]!);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    source.start();
  });
}
