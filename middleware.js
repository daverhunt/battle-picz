// Select the studio homepage before Vercel resolves the game's static index.html.
export const config = { matcher: '/' };

export default function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname !== 'www.flatworldgames.com' || url.pathname !== '/') {
    return new Response(null, { headers: { 'x-middleware-next': '1' } });
  }
  url.pathname = '/studio';
  return new Response(null, { headers: { 'x-middleware-rewrite': url.href } });
}
