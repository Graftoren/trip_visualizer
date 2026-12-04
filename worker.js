// Cloudflare Worker: CORS proxy for the Travelpayouts API
// Deploy: Cloudflare Dashboard -> Workers & Pages -> Create -> Paste this code -> Deploy
// Then copy your worker URL (https://<name>.<account>.workers.dev) into
// Trip Visualizer -> Settings -> "Flight Proxy URL"
//
// Security: only allows proxying api.travelpayouts.com, so it can't be
// abused as an open proxy for arbitrary sites.

const ALLOWED_HOST = 'api.travelpayouts.com';

export default {
  async fetch(request) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // Expect: /?url=<url-encoded full Travelpayouts URL>
      const url = new URL(request.url);
      const target = url.searchParams.get('url');

      if (!target) {
        return new Response('Missing ?url= parameter', { status: 400, headers: corsHeaders });
      }

      const targetUrl = new URL(target);
      if (targetUrl.protocol !== 'https:' || targetUrl.hostname !== ALLOWED_HOST) {
        return new Response('Only api.travelpayouts.com URLs are allowed', { status: 403, headers: corsHeaders });
      }

      const response = await fetch(targetUrl.toString(), {
        headers: { 'Accept': 'application/json' },
      });

      const body = await response.text();

      return new Response(body, {
        status: response.status,
        headers: {
          ...corsHeaders,
          'Content-Type': response.headers.get('Content-Type') || 'application/json',
        },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: String(error) }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  },
};
