export function allowedHostsGuard(env = process.env) {
  return async (url) => {
    const allowed = (env.HTTP_ALLOWED_HOSTS ?? '')
      .split(',')
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);
    if (!allowed.includes(url.hostname) && !allowed.includes(url.host)) {
      throw new Error(
        `Host "${url.host}" is not allowed: only the hosts listed in HTTP_ALLOWED_HOSTS can be reached`,
      );
    }
  };
}
