/**
 * Canonical Domain & Anti-Duplicate SEO Middleware:
 * 1. Redirects https://www.viethumanizer.io.vn/... -> https://viethumanizer.io.vn/... (301)
 * 2. Adds X-Robots-Tag: noindex, nofollow on *.pages.dev preview/backup hosts so search engines
 *    never split canonical authority or duplicate content away from https://viethumanizer.io.vn/.
 */
export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();

  if (host === 'www.viethumanizer.io.vn') {
    url.hostname = 'viethumanizer.io.vn';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();

  if (host.endsWith('.pages.dev')) {
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
};
