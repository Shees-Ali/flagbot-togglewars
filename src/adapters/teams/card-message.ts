import type { IAdaptiveCard } from '@microsoft/teams.cards';

// A card wrapped as a message activity, for posting or editing outside a reply.
export function cardMessage(card: IAdaptiveCard) {
  return {
    type: 'message' as const,
    attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', content: card }],
  };
}

export type CardMessage = ReturnType<typeof cardMessage>;
