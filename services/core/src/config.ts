import { loadPushConfig } from './lib/push.js';
import { z } from 'zod';

const list = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  CORE_HOST: z.string().default('0.0.0.0'),
  CORE_PORT: z.coerce.number().int().positive().default(4000),
  /** Public base URL of the gateway; every link handed to clients is built from it. */
  ALT_PUBLIC_URL: z.url().default('http://localhost:8080'),
  DATABASE_URL: z.string().min(1),
  /** PKCS#8 PEM (RSA). Signs access tokens; the public half is served at /.well-known/jwks.json. */
  CORE_JWT_PRIVATE_KEY: z.string().includes('PRIVATE KEY'),
  /** 32 bytes, base64. Encrypts custodial wallet keys and 2FA secrets (AES-256-GCM). */
  CORE_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 bytes, base64-encoded'),
  /** Shared by ALT services when calling /internal routes. */
  INTERNAL_SERVICE_KEY: z.string().min(32),
  // A key for ALT's trainers only (the trainer socket, /internal/trainer/*), so a training PC never holds the service key.
  TRAINER_KEY: z.string().min(32).optional(),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  MAIL_MODE: z.enum(['console', 'smtp']).default('console'),
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('ALT <no-reply@alt.local>'),
  GOOGLE_CLIENT_IDS: z.string().optional(),
  // Push notifications (Firebase Cloud Messaging): a service-account key, as JSON, a path or base64. Off when empty.
  FCM_SERVICE_ACCOUNT: z.string().optional(),
  ADMIN_EMAILS: z.string().optional(),
  CORS_ORIGINS: z.string().optional(),
  // Which proxies may say who the client is (X-Forwarded-For): loopback by default, i.e. the reverse proxy on the same
  // machine (the gateway, and Caddy on the beta). Trusting every address let anyone pick their own IP and so skip the rate limits.
  TRUST_PROXY: z.string().default('loopback'),
  STORAGE_DIR: z.string().default('.data/uploads'),
  // The time zone AIs use for "today" and the date on memories told in chat (the team is in Pakistan).
  ALT_TIME_ZONE: z.string().default('Asia/Karachi'),
  // New builds of the Android apps for the in-app updater: <dir>/<app>/release.json and <app>.apk (deploy/beta/publish-apks.sh).
  APP_UPDATES_DIR: z.string().optional(),
  RATE_LIMIT_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // Staff must have 2FA on to use the ALT Command Centre. Defaults to on in production.
  STAFF_REQUIRE_2FA: z.enum(['true', 'false']).optional(),
  // Blockchain (Module 17). Leave CHAIN_RPC_URL blank to run without a chain.
  CHAIN_RPC_URL: z.string().optional(),
  CHAIN_ID: z.coerce.number().int().positive().optional(),
  CHAIN_NAME: z.string().default('ALT chain'),
  AIT_REGISTRY_ADDRESS: z.string().optional(),
  ALT_MARKETPLACE_ADDRESS: z.string().optional(),
  RELAYER_PRIVATE_KEY: z.string().optional(),
  // The account holding the registry's GOVERNOR_ROLE (it suspends AIs). Optional: without it, the
  // ALT Command Centre can't suspend on-chain. Kept apart from the relayer, which only mints.
  GOVERNOR_PRIVATE_KEY: z.string().optional(),
  // Where ALTERA's and ALTAR's APIs run, so Core can ask them to remove content (their /internal routes).
  ALTERA_SERVICE_URL: z.string().optional(),
  ALTAR_SERVICE_URL: z.string().optional(),
  CHAIN_EXPLORER_URL: z.string().optional(),
  CHAIN_CONFIRMATIONS: z.coerce.number().int().min(1).default(1),
  // The block the contracts were deployed in (the indexers start there) and how many blocks one
  // eth_getLogs request may cover (Alchemy's free tier allows 10).
  CHAIN_DEPLOYED_AT_BLOCK: z.coerce.number().int().min(0).default(0),
  CHAIN_LOG_RANGE: z.coerce.number().int().min(1).max(100_000).default(2_000),
  // Test POL every new account receives on ALT's own test chain (chain 31337 only; never on a public
  // network). 0 = off. The beta server sets it so people can try buying, renting and subscribing.
  STARTER_TEST_POL: z.coerce.number().min(0).max(1000).default(0),
  // IPFS (Module 6): local = content-addressed files under STORAGE_DIR; pinata = pinned for real.
  IPFS_MODE: z.enum(['local', 'pinata']).default('local'),
  PINATA_JWT: z.string().optional(),
  IPFS_GATEWAY_URL: z.string().default('https://gateway.pinata.cloud'),
  // Persona engine (Module 10). Providers are tried in order; "mock" needs no key and is for development.
  // ALT's ML service (services/ml): the toxicity model and embeddings. Blank = ALT's rules alone.
  ML_URL: z.string().optional(),
  LLM_PROVIDERS: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash'),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default('deepseek-flash'),
  LLM_COMPAT_BASE_URL: z.string().optional(),
  LLM_COMPAT_API_KEY: z.string().optional(),
  LLM_COMPAT_MODEL: z.string().optional(),
  // Clearance gate before an AI can be deployed.
  CLEARANCE_MIN_TEST_MESSAGES: z.coerce.number().int().min(0).default(3),
  // ALT's system check (Module 9 FE-4): questions the owner must answer themselves, and the readiness a
  // trained version must reach on them. Defaults 3 and 50 in production; 0 and 0 elsewhere (shown, not enforced).
  CLEARANCE_MIN_EVAL_ITEMS: z.coerce.number().int().min(0).max(50).optional(),
  CLEARANCE_MIN_READINESS: z.coerce.number().min(0).max(100).optional(),
  // Training (Module 9, "the engine"). simulated = ALT's labelled stand-in, a short run of checkpoints that
  // trains nothing (development, tests, the demo); trainer = jobs wait for a real trainer to claim them
  // through /internal/trainer. Defaults to simulated outside production.
  TRAINING_MODE: z.enum(['simulated', 'trainer']).optional(),
  TRAINING_SIMULATED_SECONDS: z.coerce.number().min(0).max(120).default(10),
  // Where trained adapters answer (the inference socket). Blank = trained versions speak through the base engine.
  ADAPTER_INFERENCE_URL: z.string().optional(),
  JOBS_ENABLED: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  // Module 3: staff review every AI in the ALT Command Centre before it is minted (off: minting starts at once).
  DEPLOY_REVIEW: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  DEEP_LINK_ALTER: z.string().default('alter://handoff'),
  DEEP_LINK_ALTERA: z.string().default('altera://handoff'),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: Record<string, string | undefined> = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid ALT Core configuration:\n${issues}`);
  }
  const e = parsed.data;
  if (e.MAIL_MODE === 'smtp' && !e.SMTP_URL) throw new Error('MAIL_MODE=smtp requires SMTP_URL');
  if (e.IPFS_MODE === 'pinata' && !e.PINATA_JWT) throw new Error('IPFS_MODE=pinata requires PINATA_JWT');
  const chainOn = Boolean(e.CHAIN_RPC_URL?.trim());
  if (chainOn && (!e.CHAIN_ID || !e.AIT_REGISTRY_ADDRESS || !e.RELAYER_PRIVATE_KEY)) {
    throw new Error('CHAIN_RPC_URL is set, so CHAIN_ID, AIT_REGISTRY_ADDRESS and RELAYER_PRIVATE_KEY are required too');
  }
  const publicUrl = new URL(e.ALT_PUBLIC_URL);
  return {
    env: e.NODE_ENV,
    isProd: e.NODE_ENV === 'production',
    logLevel: e.LOG_LEVEL,
    host: e.CORE_HOST,
    port: e.CORE_PORT,
    publicUrl: e.ALT_PUBLIC_URL.replace(/\/$/, ''),
    publicHost: publicUrl.host,
    databaseUrl: e.DATABASE_URL,
    jwtPrivateKeyPem: e.CORE_JWT_PRIVATE_KEY,
    encryptionKey: Buffer.from(e.CORE_ENCRYPTION_KEY, 'base64'),
    internalServiceKey: e.INTERNAL_SERVICE_KEY,
    trainerKey: e.TRAINER_KEY || null,
    accessTokenTtl: e.ACCESS_TOKEN_TTL_SECONDS,
    refreshTokenTtlDays: e.REFRESH_TOKEN_TTL_DAYS,
    mail: { mode: e.MAIL_MODE, smtpUrl: e.SMTP_URL, from: e.MAIL_FROM },
    googleClientIds: list(e.GOOGLE_CLIENT_IDS),
    push: loadPushConfig(e.FCM_SERVICE_ACCOUNT),
    services: { altera: e.ALTERA_SERVICE_URL?.replace(/\/$/, '') || null, altar: e.ALTAR_SERVICE_URL?.replace(/\/$/, '') || null },
    adminEmails: list(e.ADMIN_EMAILS).map((s) => s.toLowerCase()),
    corsOrigins: list(e.CORS_ORIGINS),
    trustProxy: list(e.TRUST_PROXY || 'loopback'), // a blank value means the default
    storageDir: e.STORAGE_DIR,
    timeZone: e.ALT_TIME_ZONE || 'Asia/Karachi', // a blank value means the default
    appUpdatesDir: e.APP_UPDATES_DIR || '.data/app-updates',
    rateLimitEnabled: e.RATE_LIMIT_ENABLED,
    staffRequire2fa: e.STAFF_REQUIRE_2FA ? e.STAFF_REQUIRE_2FA === 'true' : e.NODE_ENV === 'production',
    chain: chainOn
      ? {
          rpcUrl: e.CHAIN_RPC_URL!,
          chainId: e.CHAIN_ID!,
          name: e.CHAIN_NAME,
          registryAddress: e.AIT_REGISTRY_ADDRESS!,
          marketplaceAddress: e.ALT_MARKETPLACE_ADDRESS,
          relayerPrivateKey: e.RELAYER_PRIVATE_KEY!,
          governorPrivateKey: e.GOVERNOR_PRIVATE_KEY || undefined,
          explorerUrl: e.CHAIN_EXPLORER_URL,
          confirmations: e.CHAIN_CONFIRMATIONS,
          deployedAtBlock: e.CHAIN_DEPLOYED_AT_BLOCK,
          logRange: e.CHAIN_LOG_RANGE,
        }
      : null,
    starterTestPol: e.STARTER_TEST_POL,
    mlUrl: e.ML_URL?.trim() || null,
    ipfs: { mode: e.IPFS_MODE, pinataJwt: e.PINATA_JWT, gatewayUrl: e.IPFS_GATEWAY_URL },
    llm: {
      // Default order: Gemini, then Groq, then DeepSeek (whichever have keys); the mock only in development.
      // Gemini 3.5 Flash answers in about 2 s with better quality; Groq is the fast fallback (owner, 4 Dec 2026).
      providers: e.LLM_PROVIDERS
        ? list(e.LLM_PROVIDERS)
        : [
            ...(e.GEMINI_API_KEY ? ['gemini'] : []),
            ...(e.GROQ_API_KEY ? ['groq'] : []),
            ...(e.DEEPSEEK_API_KEY ? ['deepseek'] : []),
            ...(e.NODE_ENV === 'production' ? [] : ['mock']),
          ],
      groqApiKey: e.GROQ_API_KEY,
      groqModel: e.GROQ_MODEL,
      geminiApiKey: e.GEMINI_API_KEY,
      geminiModel: e.GEMINI_MODEL,
      deepseekApiKey: e.DEEPSEEK_API_KEY,
      deepseekModel: e.DEEPSEEK_MODEL,
      compatBaseUrl: e.LLM_COMPAT_BASE_URL,
      compatApiKey: e.LLM_COMPAT_API_KEY,
      compatModel: e.LLM_COMPAT_MODEL,
    },
    clearance: {
      minTestMessages: e.CLEARANCE_MIN_TEST_MESSAGES,
      minEvalItems: e.CLEARANCE_MIN_EVAL_ITEMS ?? (e.NODE_ENV === 'production' ? 3 : 0),
      minReadiness: e.CLEARANCE_MIN_READINESS ?? (e.NODE_ENV === 'production' ? 50 : 0),
    },
    training: {
      mode: e.TRAINING_MODE ?? (e.NODE_ENV === 'production' ? 'trainer' : 'simulated'),
      simulatedSeconds: e.TRAINING_SIMULATED_SECONDS,
      inferenceUrl: e.ADAPTER_INFERENCE_URL?.replace(/\/$/, '') || null,
    },
    jobsEnabled: e.JOBS_ENABLED,
    deployReview: e.DEPLOY_REVIEW,
    deepLinks: {
      alter: e.DEEP_LINK_ALTER,
      altera: e.DEEP_LINK_ALTERA,
      altar: `${e.ALT_PUBLIC_URL.replace(/\/$/, '')}/handoff`,
      admin: `${e.ALT_PUBLIC_URL.replace(/\/$/, '')}/command/handoff`,
    },
  };
}
