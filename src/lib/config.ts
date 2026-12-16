// Where the database and files live. Without settings this is Docker on your own computer.
// Scripts import this file too, so it can't use "server-only" or "@/" paths.

function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} isn't set. See "Put it online" in README.md.`);
  return value;
}

// Online, a missing setting must stop the build instead of quietly pointing at Docker.
const isOnline = Boolean(process.env.VERCEL);

export const databaseUrl =
  isOnline ? need("DATABASE_URL") : (process.env.DATABASE_URL ?? "postgres://sneakerx:sneakerx@127.0.0.1:5435/sneakerx");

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
