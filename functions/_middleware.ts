/**
 * Canonical Domain Redirect Middleware:
 * Automatically redirects https://www.viethumanizer.io.vn/... -> https://viethumanizer.io.vn/... (301)
 * so session cookies, localStorage history/brand voices, and SEO canonical URLs never split across two hosts.
 */
export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  if (url.hostname.toLowerCase() === 'www.viethumanizer.io.vn') {
    url.hostname = 'viethumanizer.io.vn';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
};
