// Where the database and files live. Without settings this is Docker on your own computer.
// Scripts import this file too, so it can't use "server-only" or "@/" paths.

function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} isn't set. See "Put it online" in README.md.`);
  return value;
}

const LOCAL_DATABASE = "postgres://sneakerx:sneakerx@127.0.0.1:5435/sneakerx";
const isVercel = Boolean(process.env.VERCEL);

export const databaseUrl = isVercel ? need("DATABASE_URL") : (process.env.DATABASE_URL ?? LOCAL_DATABASE);

// An online database with files on this computer would give a live site with no photos, so a missing setting stops everything.
const isOnline = isVercel || !["127.0.0.1", "localhost"].includes(new URL(databaseUrl).hostname);

// Only test keys work, so this app can never take real money.
export const stripeKey = process.env.STRIPE_SECRET_KEY || null;
if (stripeKey && !/^(sk|rk)_test_/.test(stripeKey)) throw new Error("STRIPE_SECRET_KEY must be a test key. It starts with sk_test_.");

// For testing: a paid order leaves its pair on sale, so it can be bought again.
export const keepStock = process.env.KEEP_STOCK === "1";

// The names Neon uses for its storage settings.
export const storage =
  isOnline || process.env.AWS_ENDPOINT_URL_S3
    ? {
        endpoint: need("AWS_ENDPOINT_URL_S3"),
        region: need("AWS_REGION"),
        accessKeyId: need("AWS_ACCESS_KEY_ID"),
        secretAccessKey: need("AWS_SECRET_ACCESS_KEY"),
      }
    : { endpoint: "http://127.0.0.1:5437", region: "us-east-1", accessKeyId: "sneakerx", secretAccessKey: "sneakerx-local" };
