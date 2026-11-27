import type { CoreDeps } from '../create-core.js';
import { loadEnvironments } from '../load-environments.js';
import type { CoreConfig, Environment, Reply } from '../types/index.js';

// Answers "is Flagbot set up right?" in chat, naming the .env key behind each problem.
export async function setupReply(deps: CoreDeps): Promise<Reply> {
  let environments: Environment[];
  try {
    environments = await loadEnvironments(deps.flags, deps.config.productionEnvironments);
  } catch (error) {
    // Checking the connection is this command's job, so a failure is its answer, not a crash.
    return unreachableReply(error instanceof Error ? error.message : String(error));
  }

  const problems = findProblems(deps.config, environments);
  const ready = problems.length === 0;
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: ready ? 'success' : 'warning',
      title: ready ? 'Flagbot is ready' : 'Flagbot is connected, but needs some setup',
      text: ready
        ? 'Connected to Flagsmith. Production changes need a second person to approve.'
        : problems.map((problem) => `• ${problem}`).join('\n'),
      fields: environments.map((env) => ({
        label: env.name,
        value: env.isProduction ? 'production (turning on needs approval)' : 'not production',
      })),
      buttons: [],
      link: { label: 'Open Flagsmith', url: deps.config.dashboardUrl },
    },
  };
}

function findProblems(config: CoreConfig, environments: Environment[]): string[] {
  const problems: string[] = [];
  if (environments.length === 0) {
    problems.push('Flagsmith has no environments in this project. Check FLAGSMITH_PROJECT_ID.');
  } else if (!environments.some((env) => env.isProduction)) {
    const configured = config.productionEnvironments.join(', ');
    problems.push(
      `No environment matches FLAGBOT_PRODUCTION_ENVIRONMENTS (${configured}), so nothing needs approval. Use one of the names below.`,
    );
  }
  if (config.operators.length === 0) {
    problems.push(
      'FLAGBOT_OPERATORS is empty, so nobody can turn flags on or off. Run `whoami` to get IDs.',
    );
  }
  // Each operator's production request needs an approver who is someone else.
  const stuck = config.operators.some(
    (operator) => !config.approvers.some((approver) => approver !== operator),
  );
  if (stuck) {
    problems.push(
      'Production requests need an approver other than the requester. Add another person to FLAGBOT_APPROVERS.',
    );
  }
  return problems;
}

function unreachableReply(detail: string): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'danger',
      title: "Couldn't reach Flagsmith",
      text: `${detail}\nCheck FLAGSMITH_API_URL, FLAGSMITH_API_KEY and FLAGSMITH_PROJECT_ID in .env.`,
      fields: [],
      buttons: [],
    },
  };
}
