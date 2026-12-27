export type SceneId = 'work' | 'school' | 'projects' | 'fun' | 'contact';

export interface Prompt {
  id: SceneId;
  question: string;
  waiting: string;
  answer: string;
}

export const greeting = 'Hi, I’m William’s agent. Pick from one of the prompts below.';
export const email = 'william.park@uwaterloo.ca';

export const prompts: Prompt[] = [
  {
    id: 'work',
    question: 'What does he do for work?',
    waiting: 'Switching on some machines…',
    answer:
      'Infrastructure at Uber: the machines and systems other engineers rely on. He’s also into GPUs, the chips that AI runs on. I put a few racks of machines on the page. Go on, break one. I won’t tell him.',
  },
  {
    id: 'school',
    question: 'Where did he go to school?',
    waiting: 'Rounding up some geese…',
    answer:
      'The University of Waterloo in Canada, for computer engineering. The campus is known for its geese. See if you can get to class without upsetting one.',
  },
  {
    id: 'fun',
    question: 'What does he do for fun?',
    waiting: 'Checking the snow report…',
    answer:
      'Guitar, soccer, and snowboarding are a few of his hobbies. I couldn’t decide which to show you, so I did all three at once.',
  },
  {
    id: 'contact',
    question: 'Can I send him a message?',
    waiting: 'Finding a pen…',
    answer: 'Of course. Write it below and I’ll pass it on to him.',
  },
];
