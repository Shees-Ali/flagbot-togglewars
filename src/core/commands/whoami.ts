import { isApprover, isOperator, userKey } from '../permissions.js';
import type { Actor, CoreConfig, Reply } from '../types/index.js';

// Gives people the exact ID to paste into config, and shows what they can do today.
export function whoamiReply(config: CoreConfig, actor: Actor): Reply {
  const yesNo = (value: boolean) => (value ? 'yes' : 'no');
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: 'Your Flagbot ID',
      text: 'Add this ID to FLAGBOT_OPERATORS or FLAGBOT_APPROVERS in .env, then restart Flagbot.',
      fields: [
        { label: 'ID', value: userKey(actor) },
        { label: 'Operator', value: yesNo(isOperator(config, actor)) },
        { label: 'Approver', value: yesNo(isApprover(config, actor)) },
      ],
      buttons: [],
    },
  };
}
