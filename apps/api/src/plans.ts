/** Plan limits (spec §9, private research 09 incl. the 2026-11-20 AI update). Self-hosted installs have no limits. */
export type Plan = 'free' | 'pro' | 'admin';
export type LimitKey = 'channels' | 'competitors' | 'keywordLookups' | 'outlierSearches' | 'aiQuick' | 'aiCoach' | 'aiBrief';

/** null = no limit. keywordLookups and AI are per month, outlierSearches per UTC day, the rest in total. */
const LIMITS: Record<Exclude<Plan, 'admin'>, Record<LimitKey, number | null>> = {
  free: { channels: 1, competitors: 3, keywordLookups: 5, outlierSearches: 10, aiQuick: 20, aiCoach: 0, aiBrief: 0 },
  pro: { channels: 3, competitors: 25, keywordLookups: 60, outlierSearches: null, aiQuick: 500, aiCoach: 150, aiBrief: 6 },
};

export function limitOf(plan: string, selfHosted: boolean, key: LimitKey): number | null {
  if (selfHosted || plan === 'admin') return null;
  return (plan === 'pro' ? LIMITS.pro : LIMITS.free)[key];
}

export const UPGRADE_LINE = 'Upgrade to Pro in Settings → Plan & usage.';
/** Limit copy; free users on a server with billing get the way up. */
export function limitMessage(base: string, plan: string, billingOn: boolean): string {
  return plan === 'free' && billingOn ? `${base} ${UPGRADE_LINE}` : base;
}

/** The plan limits go by: 'admin' for an email in ADMIN_EMAILS, else the stored plan (free/pro, kept by billing). */
export function effectivePlan(config: { adminEmails: Set<string> }, u: { plan: string; email: string | null }): string {
  return u.email && config.adminEmails.has(u.email.toLowerCase()) ? 'admin' : u.plan;
}

export async function planOf(deps: { db: D1Database; config: { adminEmails: Set<string> } }, userId: string): Promise<string> {
  const u = await deps.db.prepare('SELECT plan, email FROM users WHERE id = ?').bind(userId).first<{ plan: string; email: string | null }>();
  return u ? effectivePlan(deps.config, u) : 'free';
}

const orInfinity = (n: number | null) => (n === null ? Infinity : n);

export function maxChannels(plan: string, selfHosted: boolean): number {
  return orInfinity(limitOf(plan, selfHosted, 'channels'));
}

export type AiTask = 'quick' | 'coach' | 'brief';
const TASK_LIMIT: Record<AiTask, LimitKey> = { quick: 'aiQuick', coach: 'aiCoach', brief: 'aiBrief' };
/** Included-AI uses per month. Own keys are never counted. */
export function aiLimit(plan: string, selfHosted: boolean, task: AiTask): number {
  return orInfinity(limitOf(plan, selfHosted, TASK_LIMIT[task]));
}

/** MCP tool calls per user per day on hosted servers (plan 6c). Self-hosted and admin: no limit (null). */
export const MCP_DAILY_CALLS = 500;
export function mcpLimit(selfHosted: boolean, plan: string): number | null {
  return selfHosted || plan === 'admin' ? null : MCP_DAILY_CALLS;
}
