import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_TTL = 1800;

// Include credential revision and origin so rotating credentials invalidates old sessions.
export function signedSession({
  secret,
  password,
  identifier,
  origin,
  now = () => Math.floor(Date.now() / 1000),
}) {
  if (
    typeof secret !== "string" ||
    secret.length < 32 ||
    typeof password !== "string" ||
    password.length < 12
  )
    throw Error("Missing admin secrets");
  const key = createHmac("sha256", secret)
    .update(JSON.stringify([password, identifier, origin]))
    .digest();
  const mac = (payload) => createHmac("sha256", key).update(payload).digest();
  return {
    issue() {
      const payload =
        now() + SESSION_TTL + "." + randomBytes(24).toString("hex");
      return payload + "." + mac(payload).toString("hex");
    },
    verify(token) {
      if (
        typeof token !== "string" ||
        !/^\d{1,12}\.[0-9a-f]{48}\.[0-9a-f]{64}$/.test(token)
      )
        return false;
      const [expiry, nonce, signature] = token.split(".");
      if (Number(expiry) <= now() || Number(expiry) > now() + SESSION_TTL)
        return false;
      return timingSafeEqual(
        Buffer.from(signature, "hex"),
        mac(expiry + "." + nonce),
      );
    },
  };
}

// Short-lived attempt counters are bounded and per process; configure an edge
// rate limit as well if the deployment is exposed to hostile traffic.
export function attemptsStore(now = Date.now) {
  const entries = new Map();
  return {
    get(key) {
      const entry = entries.get(key);
      if (entry?.expiry > now()) return entry.value;
      entries.delete(key);
    },
    put(key, value, { expirationTtl }) {
      for (const [id, entry] of entries)
        if (entry.expiry <= now()) entries.delete(id);
      if (!entries.has(key) && entries.size >= 4096)
        throw Error("Attempt capacity reached");
      entries.set(key, { value, expiry: now() + expirationTtl * 1000 });
    },
    take(key) {
      const count = Number(this.get(key) || 0);
      if (count >= 5) return false;
      this.put(key, String(count + 1), { expirationTtl: 300 });
      return true;
    },
    delete(key) {
      entries.delete(key);
    },
  };
}
