// www.anilumi.in -> anilumi.in, one 301 per request, path and query kept. Its own Worker because the main edge
// Worker serves static copies of pages (edge/wrangler.toml [assets]) before its code runs, on every route it has.
// Deploy: npx wrangler deploy --config edge/www/wrangler.toml
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = "anilumi.in";
    return Response.redirect(url.toString(), 301);
  },
};
