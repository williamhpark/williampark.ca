import { email as address, greeting, prompts as shown, type SceneId } from '../data/prompts';
import { showProjects } from '../data/flags';
import { withProjects } from '../data/projects';
import { isStill, play, type Player } from './canvas';
import type { FleetEvent } from './fleet';
import { FunScene } from './fun';
import { GpuScene } from './gpus';
import { honk } from './honk';
import { humanToken } from './human';
import { machineSound } from './machines';
import { acceptsEmail, cannotReceive, mailto, problemWith, send, type Message } from './message';
import { SchoolScene } from './school';
import { Sound } from './sound';
import { WorkScene } from './work';

const find = <T extends Element = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};
const onClick = (selector: string, action: () => void) =>
  find(selector).addEventListener('click', action);
const showIn = (selector: string) => (text: string) => {
  find(selector).textContent = text;
};

const prompts = showProjects ? withProjects(shown) : shown;
const stage = find('#stage');
const chat = find('#chat');
const log = find('#log');
const list = find('#prompts');
const form = find<HTMLFormElement>('#message');
const reset = find('#reset');
const problem = find('#problem');
const endpoint = import.meta.env.PUBLIC_FORM_ENDPOINT;
const siteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY;

const soundSwitch = find('#sound');
const sound = new Sound();
soundSwitch.setAttribute('aria-pressed', String(sound.on));
const onMachine = (event: FleetEvent, size: number) => machineSound(sound, event, size);
const work = new WorkScene(showIn('#fleet-status'), onMachine);
const gpus = new GpuScene(
  showIn('#gpu-status'),
  ({ question, answer, stage, phase }) => {
    const pupil = find('#pupil');
    pupil.dataset['stage'] = String(stage);
    pupil.toggleAttribute('data-asleep', phase === 'waiting' || phase === 'swapping');
    find('#pupil-question').textContent = question;
    find('#pupil-answer').textContent = answer;
  },
  onMachine,
);
const school: SchoolScene = new SchoolScene(showIn('#school-status'), () => {
  sound.play('honk', 1, (audio, output) => honk(audio, output, 0.88 + Math.random() * 0.26));
  find('#honks').textContent = `${school.honks} ${school.honks === 1 ? 'honk' : 'honks'} so far.`;
});
const fun = new FunScene(sound);
const players = {
  school: play(find('#school canvas'), school),
  fun: play(find('#fun canvas'), fun),
};
const demos = {
  machines: play(find('#work [data-demo=machines] canvas'), work),
  gpus: play(find('#work [data-demo=gpus] canvas'), gpus),
};
let demo: keyof typeof demos = 'machines';

function run<Id extends string>(all: Record<Id, Player>, showing: string | undefined) {
  for (const id in all)
    if (id === showing) all[id].start();
    else all[id].stop();
}

function showDemo(next: keyof typeof demos) {
  demo = next;
  document.querySelectorAll<HTMLElement>('#work [data-demo]').forEach((part) => {
    part.hidden = part.dataset['demo'] !== demo;
  });
  find('#show-gpus').setAttribute('aria-pressed', String(demo === 'gpus'));
  run(demos, demo);
}

const onPress = (selector: string, player: Player, action: () => void) =>
  onClick(selector, () => {
    action();
    player.wake();
  });
onClick('#show-gpus', () => showDemo(demo === 'gpus' ? 'machines' : 'gpus'));
onClick('#show-machines', () => {
  showDemo('machines');
  find('#show-gpus').focus({ preventScroll: true });
});
onPress('#break-gpu', demos.gpus, () => gpus.training.breakRandom());
onPress('#save', demos.gpus, () => gpus.training.save());
onPress('#break', demos.machines, () => work.fleet.breakRandom());
onPress('#break-rack', demos.machines, () => work.fleet.breakRack());
onPress('#repair', demos.machines, () => work.fleet.repairAll());
onPress('#walk', players.school, () => school.campus.walkTo(school.campus.door));
onPress('#honk', players.school, () => school.campus.honk());
onPress('#snack', players.school, () => school.campus.dropSnack());
onPress('#strum', players.fun, () => fun.strum());
onPress('#jump', players.fun, () => fun.jump());
onPress('#kick', players.fun, () => fun.kick());

const viewer = find<HTMLDialogElement>('#video');
const video = find<HTMLVideoElement>('#video video');
const watch = find<HTMLAnchorElement>('#watch');
watch.addEventListener('click', (event) => {
  event.preventDefault();
  if (!video.src) video.src = watch.href;
  players.fun.stop();
  viewer.showModal();
  video.muted = !sound.on;
  video.play().catch(() => {});
});
viewer.addEventListener('click', ({ target }) => {
  if (target !== video) viewer.close();
});
viewer.addEventListener('close', () => {
  video.pause();
  run(players, stage.dataset['scene']);
});

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-60, 0],
  ArrowRight: [60, 0],
  ArrowUp: [0, -40],
  ArrowDown: [0, 40],
};
find('#school canvas').addEventListener('keydown', (event) => {
  const step = STEPS[(event as KeyboardEvent).key];
  if (!step) return;
  event.preventDefault();
  const { student } = school.campus;
  school.campus.walkTo({ x: student.x + step[0], y: student.y + step[1] });
  players.school.wake();
});
onClick('#sound', () => soundSwitch.setAttribute('aria-pressed', String(sound.toggle())));
for (const event of ['click', 'pointerdown', 'pointerup', 'keydown'])
  document.addEventListener(event, () => sound.unlock(), { capture: true });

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
    // Not an h1, because without JavaScript every section shows at once.
    section.querySelector('h2')?.setAttribute('aria-level', section.hidden ? '2' : '1');
  });
  run(players, scene);
  run(demos, scene === 'work' ? demo : undefined);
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

function clearChat() {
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
reset.addEventListener('click', clearChat);
onClick('#back', () => writing(false));

const agent = find('#agent');
let winking = 0;
onClick('#agent', () => {
  clearTimeout(winking);
  agent.dataset['winking'] = '';
  winking = window.setTimeout(() => delete agent.dataset['winking'], 450);
});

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

async function failureSending(message: Message) {
  if (!(await acceptsEmail(message.email))) return cannotReceive(message.email);
  const token = siteKey && (await humanToken(find('#human'), siteKey));
  if (siteKey && !token)
    return `The check that you’re a person didn’t work. Try again, or email ${address}.`;
  if (!(await send(endpoint!, message, token)))
    return `That didn’t go through. Try again, or email ${address}.`;
  return '';
}

async function deliver(message: Message) {
  const button = find<HTMLButtonElement>('#send');
  button.disabled = true;
  problem.textContent = await failureSending(message);
  button.disabled = false;
  if (problem.textContent) return;
  say(message.note, 'visitor');
  say(`Sent. William will reply to ${message.email}.`);
  form.reset();
  writing(false);
}

const linked = prompts.find((p) => `#${p.id}` === location.hash);
clearChat();
if (linked) {
  say(linked.question, 'visitor');
  say(linked.answer);
  show(linked.id);
  history.replaceState(null, '', `#${linked.id}`);
}
