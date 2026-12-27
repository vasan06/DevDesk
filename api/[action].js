import { onRequest } from "../functions/api/[action].js";
import {
  signedSession,
  attemptsStore,
  SESSION_TTL,
} from "../server/signed-session.js";

import { allowedOrigins } from "../server/origins.js";

const attempts = attemptsStore();
export function handle(request, settings = process.env) {
  const candidate = new URL(request.url).origin;
  const origin = allowedOrigins(settings).has(candidate) ? candidate : undefined;
  let codec;
  try {
    codec = signedSession({
      secret: settings.ADMIN_SESSION_SECRET,
      password: settings.ADMIN_PASSWORD,
      identifier: [settings.ADMIN_USERNAME, settings.ADMIN_EMAIL],
      origin,
    });
  } catch {}
  return onRequest({
    request,
    env: {
      SITE_ORIGIN: origin,
      ADMIN_USERNAME: settings.ADMIN_USERNAME,
      ADMIN_EMAIL: settings.ADMIN_EMAIL,
      ADMIN_PASSWORD: settings.ADMIN_PASSWORD,
      DEV_DESK_TOKEN: settings.DEV_DESK_TOKEN,
      // Do not enable the original stateful hosted session path.
      DEV_DESK_SESSIONS: codec ? attempts : undefined,
      sessionCodec: codec,
      sessionTtl: SESSION_TTL,
      clientIP:
        request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
        "unknown",
      publishLimit: 4 * 1024 * 1024,
    },
  });
}
export default { fetch: (request) => handle(request) };
