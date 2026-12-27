import type { FleetEvent } from './fleet';
import type { Sound } from './sound';

/** Notes that sound good together in any order, so a busy fleet stays pleasant. */
const NOTES = [392, 440, 523.25, 587.33, 659.25];

function tone(
  audio: AudioContext,
  output: AudioNode,
  type: OscillatorType,
  [from, to]: [number, number],
  [wait, length]: [number, number],
) {
  const start = audio.currentTime + wait;
  const voice = audio.createOscillator();
  const volume = audio.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(from, start);
  voice.frequency.exponentialRampToValueAtTime(to, start + length);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(1, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  voice.connect(volume).connect(output);
  voice.start(start);
  voice.stop(start + length);
}

export function machineSound(sound: Sound, event: FleetEvent, size: number) {
  if (event === 'broke')
    sound.play(event, 0.16, (audio, output) => {
      tone(audio, output, 'triangle', [330, 55], [0, 0.55]);
      tone(audio, output, 'sine', [90, 40], [0, 0.25]);
    });
  if (event === 'placed') {
    const note = NOTES[Math.floor(Math.random() * NOTES.length)]! / (size > 2 ? 2 : 1);
    sound.play(event, 0.07, (audio, output) =>
      tone(audio, output, 'sine', [note, note], [0, 0.22]),
    );
  }
  if (event === 'recovered')
    sound.play(event, 0.09, (audio, output) => {
      [523.25, 659.25, 783.99].forEach((note, i) =>
        tone(audio, output, 'sine', [note, note], [i * 0.1, 0.45]),
      );
    });
}
