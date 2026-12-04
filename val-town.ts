// Val Town version of the Travelpayouts CORS proxy.
//
// Setup (~5 min, free):
//   1. Go to https://www.val.town and sign in with GitHub
//   2. Click "New" -> "Val" -> give it a name (e.g. trip-proxy)
//   3. Delete the template code and paste THIS file
//   4. Save - Val Town gives you an https://*.val.run URL
//   5. In Trip Visualizer -> Settings -> Flight Proxy URL, paste that URL
//
// Security: only proxies api.travelpayouts.com - not an open proxy.

const ALLOWED_HOST = "api.travelpayouts.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const target = url.searchParams.get("url");

    if (!target) {
      return new Response("Missing ?url= parameter", { status: 400, headers: corsHeaders });
    }

    const targetUrl = new URL(target);
    if (targetUrl.protocol !== "https:" || targetUrl.hostname !== ALLOWED_HOST) {
      return new Response("Only api.travelpayouts.com URLs are allowed", { status: 403, headers: corsHeaders });
    }

    const response = await fetch(targetUrl.toString(), {
      headers: { Accept: "application/json" },
    });

    return new Response(await response.text(), {
      status: response.status,
      headers: {
        ...corsHeaders,
        "Content-Type": response.headers.get("Content-Type") || "application/json",
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
