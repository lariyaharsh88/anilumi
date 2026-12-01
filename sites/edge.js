// Front Worker for a site whose pages are also kept as static files (sites/<site>/wrangler.toml [assets]).
// Cloudflare serves a matching static file without running this code: no CPU, no Worker request for the app.
// Everything else (APIs, forms, payments, webhooks, the long tail, images) goes to the app Worker unchanged,
// through the APP service binding: same method, headers, body and request.cf.
export default {
  fetch(request, env) {
    return env.APP.fetch(request);
  },
};
