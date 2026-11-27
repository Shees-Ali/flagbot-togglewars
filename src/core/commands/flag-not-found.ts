import type { FlagsPort } from '../../ports/index.js';
import { closestNames } from '../closest-names.js';
import type { Reply } from '../types/index.js';
import { userErrorReply } from './user-error.js';

const SUGGESTION_LIMIT = 5;
const PREFIX_LENGTH = 3;
// Flagsmith's largest page, so one call covers most projects.
const CANDIDATE_LIMIT = 100;

// A near miss is usually a typo, so offer the closest names instead of a dead end.
export async function flagNotFoundReply(flags: FlagsPort, flagName: string): Promise<Reply> {
  // Flagsmith only matches substrings, so search by the start of the name and rank the results here.
  const candidates = await flags.searchFlags(flagName.slice(0, PREFIX_LENGTH), CANDIDATE_LIMIT);
  const similar = closestNames(
    flagName,
    candidates.map((flag) => flag.name),
    SUGGESTION_LIMIT,
  );
  const hint =
    similar.length > 0
      ? `Did you mean: ${similar.join(', ')}?`
      : 'Try `search <text>` to find a name.';
  return userErrorReply(`No flag named ${flagName}`, hint);
}
