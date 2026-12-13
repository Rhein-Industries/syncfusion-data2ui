/**
 * Resolve a trusted panel address to a gRPC-Web base URL. A root-relative path uses
 * the page's origin (the empty prefix means its root). Invalid addresses return null.
 */
export function resolveGrpcEndpoint(address: string): string | null {
  const value = address.trim();
  if (!value || /[\s\\?#]/.test(value) || value.startsWith('//')) return null;
  if (value.startsWith('/')) return value.replace(/\/+$/, '');

  const explicit = /^https?:\/\//i.test(value);
  if (!explicit && value.includes('://')) return null;
  const authority = value.replace(/^https?:\/\//i, '').split('/')[0];
  if (!authority || authority.includes('@') || authority.endsWith(':')) return null;

  // Choose the protocol before parsing so the URL parser keeps non-default ports.
  const loopback = /^(?:localhost\.?|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(authority);
  try {
    const url = new URL(explicit ? value : (loopback ? 'http://' : 'https://') + value);
    return url.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}
