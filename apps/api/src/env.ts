import { LLM_PRESETS, type LlmProviderId } from '@viewproof/providers';
/** Worker bindings. Secrets come from .dev.vars locally and Wrangler secrets in production. */
export interface Env {
  DB: D1Database;
  APP_URL: string;
  SELF_HOSTED?: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  TOKEN_KEY: string;
  /** Built web app (apps/web/dist), see wrangler.toml [assets]. */
  ASSETS?: Fetcher;
  /** Optional YouTube search interest via DataForSEO Google Trends; off unless DATAFORSEO_DISPLAY_OK=yes. */
  DATAFORSEO_LOGIN?: string;
  DATAFORSEO_PASSWORD?: string;
  DATAFORSEO_DISPLAY_OK?: string;
  /** Optional YouTube Data API key: competitor @handles and current subscriber counts. */
  YOUTUBE_API_KEY?: string;
  /** Optional R2 bucket for the data pool archive. */
  POOL?: R2Bucket;
  /** Feed fetches per hourly Cron run (default 10 fits Workers Free: ~4 D1 queries each, 50 per invocation). Paid: 45. */
  CRON_FEED_BUDGET?: string;
  /** Included AI (spec S6). Provider defaults to anthropic; models default from the provider preset. */
  AI_PROVIDER?: string;
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_QUICK_MODEL?: string;
  AI_COACH_MODEL?: string;
  /** Model for the weekly brief (the agent's decisions); defaults to AI_COACH_MODEL. */
  AI_BRIEF_MODEL?: string;
  /** Optional billing (plan 7): all three set and SELF_HOSTED not true turns it on. */
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_ID?: string;
  /** Shown on /privacy and /terms (Google's OAuth verification needs a reachable contact). */
  OPERATOR_NAME?: string;
  CONTACT_EMAIL?: string;
  /** Postal address for the legal notice (/imprint); German law (§ 5 DDG) needs it for a commercial service. Lines split by \n. */
  OPERATOR_ADDRESS?: string;
  /** Comma-separated sign-in emails that get the admin plan: no limits at all. */
  ADMIN_EMAILS?: string;
}

export interface BillingConfig { secretKey: string; webhookSecret: string; priceId: string }

export interface AiConfig { provider: LlmProviderId; apiKey: string; baseUrl: string | null; quickModel: string; coachModel: string; briefModel: string }

export interface Config {
  appUrl: string;
  /** Normalised origin of appUrl (scheme://host[:port]), used for the request origin check. */
  appOrigin: string;
  selfHosted: boolean;
  secureCookies: boolean;
  googleClientId: string;
  googleClientSecret: string;
  tokenKey: string;
  youtubeApiKey: string | null;
  cronFeedBudget: number;
  /** Included AI, or null when the server has none. */
  ai: AiConfig | null;
  /** Stripe billing, or null when this server has none (self-hosted or not configured). */
  billing: BillingConfig | null;
  /** Who runs this server, for the privacy and terms pages; null fields are said to be unset. */
  operator: { name: string | null; contact: string | null; address: string | null };
  /** Lower-cased admin emails (ADMIN_EMAILS); admins have no limits. */
  adminEmails: Set<string>;
}

export function parseConfig(env: Env): Config {
  for (const k of ['APP_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'TOKEN_KEY'] as const) {
    if (!env[k]) throw new Error(`${k} is not set`);
  }
  const appUrl = env.APP_URL.replace(/\/+$/, '');
  let keyBytes = 0;
  try {
    keyBytes = atob(env.TOKEN_KEY).length;
  } catch {
    keyBytes = 0;
  }
  if (keyBytes !== 32) throw new Error('TOKEN_KEY must be 32 bytes (base64). Generate one with: openssl rand -base64 32');
  return {
    appUrl,
    appOrigin: new URL(appUrl).origin,
    selfHosted: env.SELF_HOSTED === 'true',
    secureCookies: appUrl.startsWith('https://'),
    googleClientId: env.GOOGLE_CLIENT_ID,
    googleClientSecret: env.GOOGLE_CLIENT_SECRET,
    tokenKey: env.TOKEN_KEY,
    youtubeApiKey: env.YOUTUBE_API_KEY || null,
    ai: parseAi(env),
    billing: env.SELF_HOSTED !== 'true' && env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_ID
      ? { secretKey: env.STRIPE_SECRET_KEY, webhookSecret: env.STRIPE_WEBHOOK_SECRET, priceId: env.STRIPE_PRICE_ID }
      : null,
    operator: { name: env.OPERATOR_NAME?.trim() || null, contact: env.CONTACT_EMAIL?.trim() || null, address: env.OPERATOR_ADDRESS?.replace(/\\n/g, '\n').trim() || null },
    adminEmails: new Set((env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)),
    cronFeedBudget: Math.min(Math.max(Number(env.CRON_FEED_BUDGET) || 10, 1), 200),
  };
}

function parseAi(env: Env): AiConfig | null {
  const provider = (env.AI_PROVIDER || 'anthropic') as LlmProviderId;
  if (!(provider in LLM_PRESETS)) throw new Error(`AI_PROVIDER must be one of: ${Object.keys(LLM_PRESETS).join(', ')}`);
  const baseUrl = provider === 'custom' ? env.AI_BASE_URL || null : null;
  // A local model behind a custom URL needs no key.
  if (!env.AI_API_KEY && !(provider === 'custom' && baseUrl)) return null;
  if (provider === 'custom' && !baseUrl) throw new Error('AI_BASE_URL is required when AI_PROVIDER=custom');
  const preset = LLM_PRESETS[provider];
  const quickModel = env.AI_QUICK_MODEL || preset.quickModel;
  const coachModel = env.AI_COACH_MODEL || preset.coachModel;
  if (!quickModel || !coachModel) throw new Error(`AI_QUICK_MODEL and AI_COACH_MODEL are required for ${provider}`);
  return { provider, apiKey: env.AI_API_KEY ?? '', baseUrl, quickModel, coachModel, briefModel: env.AI_BRIEF_MODEL || coachModel };
}
