import type {
  IAdaptiveCard,
  IExecuteAction,
  IFactSet,
  IOpenUrlAction,
  ITextBlock,
  TextColor,
} from '@microsoft/teams.cards';
import type { MessageButton, MessageField, NeutralMessage, Tone } from '../../core/types/index.js';
import { CARD_VERB, toCardData } from './card-actions.js';
import { escapeCardText } from './escape-card-text.js';

// 1.5 is the newest Adaptive Card version Teams renders on every client.
const CARD_VERSION = '1.5';

// The title's colour carries the tone, like the emoji does in Slack.
const TONE_COLOR: Record<Tone, TextColor> = {
  info: 'Default',
  success: 'Good',
  warning: 'Warning',
  danger: 'Attention',
};

// Draws a neutral core message as an Adaptive Card; fallbackText is for notifications and old clients.
export function renderCard(message: NeutralMessage): IAdaptiveCard {
  const body: IAdaptiveCard['body'] = [titleBlock(message.tone, message.title)];
  if (message.text) body.push(textBlock(message.text));
  if (message.fields.length > 0) body.push(factSet(message.fields));
  const actions = [
    ...message.buttons.map(executeAction),
    ...(message.link ? [openUrlAction(message.link.label, message.link.url)] : []),
  ];
  return {
    type: 'AdaptiveCard',
    version: CARD_VERSION,
    fallbackText: message.title,
    body,
    ...(actions.length > 0 ? { actions } : {}),
  };
}

function titleBlock(tone: Tone, title: string): ITextBlock {
  return {
    type: 'TextBlock',
    text: escapeCardText(title),
    weight: 'Bolder',
    size: 'Medium',
    color: TONE_COLOR[tone],
    wrap: true,
  };
}

function textBlock(text: string): ITextBlock {
  return { type: 'TextBlock', text: escapeCardText(text), wrap: true };
}

// A blank value shows as (none), the same as in Slack, so a missing value is visible.
function factSet(fields: MessageField[]): IFactSet {
  return {
    type: 'FactSet',
    facts: fields.map((field) => ({
      title: escapeCardText(field.label),
      value: escapeCardText(field.value.trim() === '' ? '(none)' : field.value),
    })),
  };
}

// Action.Execute sends the click to the bot as an invoke, which can answer with a new card.
function executeAction(button: MessageButton): IExecuteAction {
  return {
    type: 'Action.Execute',
    title: button.label,
    verb: CARD_VERB,
    style: button.style === 'primary' ? 'positive' : 'destructive',
    data: toCardData(button.action),
  };
}

function openUrlAction(title: string, url: string): IOpenUrlAction {
  return { type: 'Action.OpenUrl', title, url };
}
