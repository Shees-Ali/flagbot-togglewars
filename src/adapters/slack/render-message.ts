import type { types } from '@slack/bolt';
import type { MessageButton, MessageField, NeutralMessage, Tone } from '../../core/types/index.js';
import { toActionId } from './action-ids.js';
import { escapeMrkdwn } from './escape-mrkdwn.js';

// Slack's own limits; going over them makes Slack reject the whole message.
const SECTION_TEXT_LIMIT = 3000;
const FIELD_TEXT_LIMIT = 2000;
const FIELDS_PER_SECTION = 10;
const BUTTON_LABEL_LIMIT = 75;

// Block Kit has no coloured blocks, so the tone shows as an emoji before the title.
const TONE_EMOJI: Record<Tone, string> = {
  info: ':information_source:',
  success: ':white_check_mark:',
  warning: ':warning:',
  danger: ':red_circle:',
};

// What chat.postMessage and respond() both accept.
export type SlackMessage = { text: string; blocks: types.KnownBlock[] };

// Draws a neutral core message as Block Kit; text is the fallback for notifications and screen readers.
export function renderMessage(message: NeutralMessage): SlackMessage {
  const blocks: types.KnownBlock[] = [titleBlock(message.tone, message.title)];
  if (message.text) blocks.push(textBlock(message.text));
  blocks.push(...fieldBlocks(message.fields));
  if (message.buttons.length > 0) blocks.push(buttonsBlock(message.buttons));
  if (message.link) blocks.push(linkBlock(message.link.label, message.link.url));
  return { text: escapeMrkdwn(message.title), blocks };
}

function titleBlock(tone: Tone, title: string): types.SectionBlock {
  return { type: 'section', text: mrkdwn(`${TONE_EMOJI[tone]} *${escapeMrkdwn(title)}*`) };
}

function textBlock(text: string): types.SectionBlock {
  return { type: 'section', text: mrkdwn(escapeMrkdwn(text)) };
}

// Slack allows at most 10 fields per section, so longer lists spill into more sections.
function fieldBlocks(fields: MessageField[]): types.SectionBlock[] {
  const blocks: types.SectionBlock[] = [];
  for (let start = 0; start < fields.length; start += FIELDS_PER_SECTION) {
    const chunk = fields.slice(start, start + FIELDS_PER_SECTION);
    blocks.push({ type: 'section', fields: chunk.map(fieldText) });
  }
  return blocks;
}

// Slack rejects empty text, so a blank value shows as (none).
function fieldText(field: MessageField): types.MrkdwnElement {
  const value = field.value.trim() === '' ? '(none)' : field.value;
  return mrkdwn(`*${escapeMrkdwn(field.label)}*\n${escapeMrkdwn(value)}`, FIELD_TEXT_LIMIT);
}

// The button's value carries the approval ID, so a click needs no lookup on our side.
function buttonsBlock(buttons: MessageButton[]): types.ActionsBlock {
  return {
    type: 'actions',
    elements: buttons.map((button) => ({
      type: 'button',
      action_id: toActionId(button.action.name),
      value: button.action.approvalId,
      style: button.style,
      text: { type: 'plain_text', text: truncate(button.label, BUTTON_LABEL_LIMIT) },
    })),
  };
}

// A plain link, not a URL button: URL buttons also send a click that Bolt would need to ack.
function linkBlock(label: string, url: string): types.ContextBlock {
  return {
    type: 'context',
    elements: [mrkdwn(`<${escapeMrkdwn(url)}|${escapeMrkdwn(label)}>`)],
  };
}

function mrkdwn(text: string, limit = SECTION_TEXT_LIMIT): types.MrkdwnElement {
  return { type: 'mrkdwn', text: truncate(text, limit) };
}

// Cuts text that is too long for Slack and shows that something was left out.
function truncate(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}
