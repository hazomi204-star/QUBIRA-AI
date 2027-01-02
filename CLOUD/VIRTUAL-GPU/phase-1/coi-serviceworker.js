const COOP = "same-origin";
const COEP = "require-corp";
const CORP = "same-origin";

self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

function withIsolationHeaders(response) {
  if (!response || response.type === "opaque" || response.type === "opaqueredirect") return response;
  const headers = new Headers(response.headers);
  headers.set("Cross-Origin-Opener-Policy", COOP);
  headers.set("Cross-Origin-Embedder-Policy", COEP);
  headers.set("Cross-Origin-Resource-Policy", CORP);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== "GET") return;
  event.respondWith(
    fetch(request).then(withIsolationHeaders).catch(() => {
      if (request.mode === "navigate") {
        return new Response("This offline demo is not cached. Reconnect and reload.", {
          status: 503,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cross-Origin-Opener-Policy": COOP,
            "Cross-Origin-Embedder-Policy": COEP,
            "Cross-Origin-Resource-Policy": CORP
          }
        });
      }
      return Response.error();
    })
  );
});
