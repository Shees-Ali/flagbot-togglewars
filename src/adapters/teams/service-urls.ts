// Where to send a message for each conversation, as Teams (or the Playground) told us on the last activity.
export type ServiceUrls = {
  remember(conversationId: string, serviceUrl: string | undefined): void;
  urlFor(conversationId: string): string | undefined;
};

// Kept in memory: real Teams works without it, and the Playground's address changes every run anyway.
export function createServiceUrls(): ServiceUrls {
  const urls = new Map<string, string>();
  return {
    remember(conversationId, serviceUrl) {
      if (serviceUrl) urls.set(conversationId, serviceUrl);
    },
    urlFor(conversationId) {
      return urls.get(conversationId);
    },
  };
}
