import { serverApiBase } from '@/lib/serverSite';

// Older embed snippets point at /widget/chat.js on the panel domain, which nginx
// routes to the frontend. Serve the backend script from here so those keep working.
export async function GET() {
  try {
    const r = await fetch(`${await serverApiBase()}/widget/chat.js`, { cache: 'no-store' });
    if (!r.ok) return new Response('/* widget script unavailable */', { status: 502 });
    return new Response(await r.text(), {
      headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
  } catch {
    return new Response('/* widget script unavailable */', { status: 502 });
  }
}
