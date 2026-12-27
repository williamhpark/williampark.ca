import type { Prompt } from './prompts';

export interface Project {
  name: string;
  description: string;
  links: { label: string; href: string }[];
}

export const projects: Project[] = [
  {
    name: 'Project 1',
    description: 'What it does, who it’s for, and what made it hard to build.',
    links: [],
  },
  {
    name: 'Project 2',
    description: 'What it does, who it’s for, and what made it hard to build.',
    links: [],
  },
  {
    name: 'Project 3',
    description: 'What it does, who it’s for, and what made it hard to build.',
    links: [],
  },
];

const prompt: Prompt = {
  id: 'projects',
  question: 'What has he built?',
  waiting: 'Clearing the workbench…',
  answer: 'A few side projects. These are the ones he’d want you to see first.',
};

export const withProjects = (prompts: Prompt[]) => [
  ...prompts.slice(0, 2),
  prompt,
  ...prompts.slice(2),
];
