import type { ChatPort } from '../../ports/index.js';
import { cardMessage, type CardMessage } from './card-message.js';
import { renderCard } from './render-card.js';
import type { ServiceUrls } from './service-urls.js';

// Creates a message in a conversation; serviceUrl is undefined when we have never heard from it.
export type CreateActivity = (
  serviceUrl: string | undefined,
  conversationId: string,
  activity: CardMessage,
) => Promise<unknown>;

// Posts notifications as Adaptive Cards to the conversation that subscribed.
export function createTeamsChat(create: CreateActivity, serviceUrls: ServiceUrls): ChatPort {
  return {
    async post(place, message) {
      const card = cardMessage(renderCard(message));
      await create(serviceUrls.urlFor(place.conversationId), place.conversationId, card);
    },
  };
}
