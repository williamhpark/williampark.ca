import { email as address, greeting, prompts as shown, type SceneId } from '../data/prompts';
import { showProjects } from '../data/flags';
import { withProjects } from '../data/projects';
import { isStill, play, type Player } from './canvas';
import { FunScene } from './fun';
import { GpuScene } from './gpus';
import { honk } from './honk';
import { machineSound } from './machines';
import { acceptsEmail, cannotReceive, mailto, problemWith, send } from './message';
import { SchoolScene } from './school';
import { Sound } from './sound';
import { WorkScene } from './work';

const find = <T extends Element = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};
const onClick = (id: string, action: () => void) => find(id).addEventListener('click', action);

const prompts = showProjects ? withProjects(shown) : shown;
const stage = find('#stage');
const chat = find('#chat');
const log = find('#log');
const list = find('#prompts');
const form = find<HTMLFormElement>('#message');
const reset = find('#reset');
const problem = find('#problem');
const endpoint = import.meta.env.PUBLIC_FORM_ENDPOINT;

const soundSwitch = find('#sound');
const sound = new Sound((audible) => soundSwitch.setAttribute('aria-pressed', String(audible)));
const work: WorkScene = new WorkScene(
  (status) => {
    find('#fleet-status').textContent = status;
  },
  (event, size) => machineSound(sound, event, size),
);
const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-60, 0],
  ArrowRight: [60, 0],
  ArrowUp: [0, -40],
  ArrowDown: [0, 40],
};
const gpus: GpuScene = new GpuScene(
  (status) => {
    find('#gpu-status').textContent = status;
  },
  ({ question, answer, stage, phase }) => {
    const pupil = find('#pupil');
    pupil.dataset['stage'] = String(stage);
    pupil.toggleAttribute('data-asleep', phase === 'waiting' || phase === 'swapping');
    find('#pupil-question').textContent = question;
    find('#pupil-answer').textContent = answer;
  },
  (event, size) => machineSound(sound, event, size),
);
const school: SchoolScene = new SchoolScene(
  (message) => {
    find('#school-status').textContent = message;
  },
  () => {
    sound.play('honk', 1, (audio, output) => honk(audio, output, 0.88 + Math.random() * 0.26));
    find('#honks').textContent = `${school.honks} ${school.honks === 1 ? 'honk' : 'honks'} so far.`;
  },
);
const fun = new FunScene(sound);
const players: Partial<Record<SceneId, Player>> = {
  work: play(find('#work [data-demo=machines] canvas'), work),
  school: play(find('#school canvas'), school),
  fun: play(find('#fun canvas'), fun),
};

const gpuPlayer = play(find('#work [data-demo=gpus] canvas'), gpus);
let demo: 'machines' | 'gpus' = 'machines';

function runDemo(open: boolean) {
  for (const [name, player] of [
    ['machines', players.work!],
    ['gpus', gpuPlayer],
  ] as const)
    if (open && demo === name) player.start();
    else player.stop();
}

function showDemo(next: typeof demo) {
  demo = next;
  document.querySelectorAll<HTMLElement>('#work [data-demo]').forEach((part) => {
    part.hidden = part.dataset['demo'] !== demo;
  });
  find('#show-gpus').setAttribute('aria-pressed', String(demo === 'gpus'));
  runDemo(true);
}

const act = (scene: SceneId, action: () => unknown) => () => {
  action();
  players[scene]?.wake();
};
onClick('#show-gpus', () => showDemo(demo === 'gpus' ? 'machines' : 'gpus'));
onClick('#show-machines', () => {
  showDemo('machines');
  find('#show-gpus').focus({ preventScroll: true });
});
onClick('#break-gpu', () => gpus.training.breakRandom());
onClick('#save', () => gpus.training.save());
onClick(
  '#break',
  act('work', () => work.fleet.breakRandom()),
);
onClick(
  '#break-rack',
  act('work', () => work.fleet.breakRack()),
);
onClick(
  '#repair',
  act('work', () => work.fleet.repairAll()),
);
onClick(
  '#walk',
  act('school', () => school.campus.walkTo(school.campus.door)),
);
onClick(
  '#honk',
  act('school', () => school.campus.honk()),
);
onClick(
  '#snack',
  act('school', () => school.campus.dropSnack()),
);
find('#school canvas').addEventListener('keydown', (event) => {
  const step = STEPS[(event as KeyboardEvent).key];
  if (!step) return;
  event.preventDefault();
  const { student } = school.campus;
  act('school', () => school.campus.walkTo({ x: student.x + step[0], y: student.y + step[1] }))();
});
onClick('#sound', () => sound.toggle());
for (const event of ['click', 'pointerdown', 'pointerup', 'keydown'])
  document.addEventListener(
    event,
    ({ target }) => {
      // The switch turns sound on by itself. Unlocking first would make it turn sound off.
      if (!soundSwitch.contains(target as Node)) sound.unlock();
    },
    { capture: true },
  );
onClick(
  '#strum',
  act('fun', () => fun.strum()),
);
onClick(
  '#jump',
  act('fun', () => fun.jump()),
);
onClick(
  '#kick',
  act('fun', () => fun.kick()),
);

let timer = 0;
const after = (action: () => void) => {
  clearTimeout(timer);
  chat.dataset['busy'] = '';
  timer = window.setTimeout(
    () => {
      delete chat.dataset['busy'];
      action();
    },
    isStill() ? 150 : 1100,
  );
};

function say(text: string, from: 'agent' | 'visitor' | 'waiting' = 'agent') {
  log.querySelector('.waiting')?.remove();
  const line = document.createElement('p');
  line.className = from;
  line.textContent = text;
  log.append(line);
  log.scrollTop = log.scrollHeight;
}

function show(scene: SceneId | 'home') {
  stage.dataset['scene'] = scene;
  document.querySelectorAll<HTMLElement>('#stage > section').forEach((section) => {
    section.hidden = section.id !== scene;
  });
  Object.entries(players).forEach(([id, player]) =>
    id === scene ? player.start() : player.stop(),
  );
  runDemo(scene === 'work');
  list.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset['prompt'] === scene));
  });
  writing(scene === 'contact');
  reset.hidden = scene === 'home';
}

function writing(on: boolean) {
  form.hidden = !on;
  list.hidden = on;
  problem.textContent = '';
}

function bringIntoView() {
  if (chat.getBoundingClientRect().top < stage.getBoundingClientRect().bottom) return;
  stage.scrollIntoView({ block: 'start', behavior: isStill() ? 'auto' : 'smooth' });
}

function ask(id: SceneId) {
  const prompt = prompts.find((p) => p.id === id)!;
  reset.hidden = false;
  say(prompt.question, 'visitor');
  say(prompt.waiting, 'waiting');
  after(() => {
    say(prompt.answer);
    show(id);
    history.replaceState(null, '', `#${id}`);
    bringIntoView();
  });
}

function startOver() {
  clearTimeout(timer);
  delete chat.dataset['busy'];
  log.replaceChildren();
  say(greeting);
  show('home');
  form.reset();
  history.replaceState(null, '', location.pathname);
}

list.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-prompt]');
  if (button) ask(button.dataset['prompt'] as SceneId);
});
reset.addEventListener('click', startOver);
onClick('#back', () => writing(false));

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const message = {
    email: String(data.get('email')).trim(),
    note: String(data.get('note')).trim(),
  };
  problem.textContent = problemWith(message);
  if (problem.textContent || data.get('website')) return;
  if (!endpoint) {
    location.href = mailto(address, message);
    say('Your email app should open with the message ready. Press send there to finish.');
    return;
  }
  void deliver(message);
});

async function deliver(message: { email: string; note: string }) {
  const button = find<HTMLButtonElement>('#send');
  button.disabled = true;
  if (!(await acceptsEmail(message.email))) {
    button.disabled = false;
    problem.textContent = cannotReceive(message.email);
    return;
  }
  const sent = await send(endpoint!, message);
  button.disabled = false;
  if (!sent) {
    problem.textContent = `That didn’t go through. Try again, or email ${address}.`;
    return;
  }
  say(message.note, 'visitor');
  say(`Sent. William will reply to ${message.email}.`);
  form.reset();
  writing(false);
}

const linked = prompts.find((p) => `#${p.id}` === location.hash);
startOver();
if (linked) {
  say(linked.question, 'visitor');
  say(linked.answer);
  show(linked.id);
  history.replaceState(null, '', `#${linked.id}`);
}
