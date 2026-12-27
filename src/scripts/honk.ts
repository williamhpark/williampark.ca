/** A goose honk made from scratch: a buzzy note that breaks upwards, shaped like a voice. */
export function honk(
  audio: BaseAudioContext,
  output: AudioNode,
  pitch = 1,
  at = audio.currentTime,
) {
  const end = at + 0.42;
  const voice = audio.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(290 * pitch, at);
  voice.frequency.setValueAtTime(310 * pitch, at + 0.09);
  voice.frequency.exponentialRampToValueAtTime(500 * pitch, at + 0.13);
  voice.frequency.exponentialRampToValueAtTime(415 * pitch, end);

  const rasp = audio.createOscillator();
  const raspDepth = audio.createGain();
  rasp.frequency.value = 62;
  raspDepth.gain.value = 16 * pitch;
  rasp.connect(raspDepth).connect(voice.frequency);

  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.28, at + 0.1);
  volume.gain.exponentialRampToValueAtTime(0.9, at + 0.15);
  volume.gain.exponentialRampToValueAtTime(0.5, at + 0.3);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);

  for (const [frequency, sharpness, level] of [
    [1050, 3.2, 0.5],
    [1900, 4, 0.3],
    [480, 1.2, 0.25],
  ] as const) {
    const throat = audio.createBiquadFilter();
    const mix = audio.createGain();
    throat.type = 'bandpass';
    throat.frequency.value = frequency * pitch;
    throat.Q.value = sharpness;
    mix.gain.value = level;
    voice.connect(throat).connect(mix).connect(volume);
  }
  volume.connect(output);
  for (const source of [voice, rasp]) {
    source.start(at);
    source.stop(end);
  }
}
