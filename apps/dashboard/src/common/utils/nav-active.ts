/**
 * Whether `pathname` matches any of the given patterns. A trailing `/*` matches
 * the base path and anything nested below it; everything else is exact.
 */
export function isActivePath(pathname: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    if (pattern.endsWith('/*')) {
      const base = pattern.slice(0, -2);
      return pathname === base || pathname.startsWith(`${base}/`);
    }
    return pathname === pattern;
  });
}
