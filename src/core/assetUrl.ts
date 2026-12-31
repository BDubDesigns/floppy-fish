/**
 * Paths to files the game loads while it runs (the pose model). From RuneSweat, where a path that
 * began with "/" worked on localhost and was a 404 on the live site, so the model silently never
 * loaded. These are always relative to the page.
 */
export function assetUrl(path: string, base: string = import.meta.env.BASE_URL): string {
  const relative = path.replace(/^\/+/, '');
  const from = base === '/' || base === '' ? './' : base;
  return from.endsWith('/') ? from + relative : `${from}/${relative}`;
}
