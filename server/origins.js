// Only exact trusted, deployment-supplied origins; never trust forwarded host headers.
export function allowedOrigins(settings) {
  const values = [settings.SITE_ORIGIN, ...['VERCEL_URL','VERCEL_PROJECT_PRODUCTION_URL','VERCEL_BRANCH_URL'].map(k => {
    const host = settings[k]?.trim();
    return host && /^[a-z0-9.-]+$/i.test(host) ? 'https://' + host : undefined;
  })];
  return new Set(values.flatMap(value => {
    if (!value) return [];
    try {
      const url = new URL(value.trim());
      return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash ? [url.origin] : [];
    } catch { return []; }
  }));
}
