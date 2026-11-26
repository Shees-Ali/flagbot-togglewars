// The rules the core needs from config: who may do what, and what counts as production.
export type CoreConfig = {
  productionEnvironments: string[];
  // Users as platform:userId, e.g. slack:U123.
  operators: string[];
  approvers: string[];
  approvalTtlMinutes: number;
  dashboardUrl: string;
};
