import type { ChatAction } from './chat.js';

// Colour and mood of a message: info is neutral, danger is for errors and kill switches.
export type Tone = 'info' | 'success' | 'warning' | 'danger';

// One label and value row, e.g. production: on.
export type MessageField = { label: string; value: string };

// A button that sends a ChatAction back to the core when clicked.
export type MessageButton = { label: string; style: 'primary' | 'danger'; action: ChatAction };

// A chat message with no Slack or Teams details; adapters turn it into Block Kit or Adaptive Cards.
export type NeutralMessage = {
  tone: Tone;
  title: string;
  text?: string;
  fields: MessageField[];
  buttons: MessageButton[];
  link?: { label: string; url: string };
};
