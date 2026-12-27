/** How much training each answer below takes, as a share of the whole run. */
export const STAGES = [0, 0.12, 0.3, 0.5, 0.7, 0.9];

export interface Lesson {
  question: string;
  /** One answer per stage, from nonsense to expert. */
  answers: [string, string, string, string, string, string];
}

/** What the AI in the GPU demo learns, one lesson per training run. */
export const lessons: Lesson[] = [
  {
    question: 'What is a goose?',
    answers: [
      'goo goo 7 the the sss',
      'Goose is is a chair.',
      'A goose is a kind of fish.',
      'A goose is a bird.',
      'A goose is a large water bird that honks.',
      'A goose is a large water bird that honks, hisses, and wants your lunch.',
    ],
  },
  {
    question: 'How do I learn guitar?',
    answers: [
      'gtr gtr blue blue 4',
      'Put the guitar in the soup.',
      'Shout at the guitar until it plays.',
      'Press the strings.',
      'Learn a few chords and practice slowly.',
      'Learn three chords, practice a little every day, and apologize to your neighbors.',
    ],
  },
  {
    question: 'It’s raining in Seattle. What do I need?',
    answers: [
      'rain rain wet 9 rain',
      'You need a spoon.',
      'You need to close the sky.',
      'You need an umbrella.',
      'You need a waterproof jacket.',
      'You need a jacket with a hood. Only visitors bring an umbrella.',
    ],
  },
];
