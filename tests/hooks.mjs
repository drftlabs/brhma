export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.\w+$/.test(specifier) && context.parentURL?.includes('/lib/')) return next(specifier + '.js', context);
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url.includes('/lib/') && url.endsWith('.js')) return next(url, { ...context, format: 'module' });
  return next(url, context);
}
