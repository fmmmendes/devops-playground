// Runtime proxy to the backend (replaces the old nginx /api/ location).
// BACKEND_URL is read per request, so the same image works in every environment.
export const dynamic = 'force-dynamic';

const BACKEND_URL = () => process.env.BACKEND_URL || 'http://backend:3000';

export async function GET(request, { params }) {
  const { path } = await params;
  try {
    const upstream = await fetch(`${BACKEND_URL()}/api/${path.join('/')}`, { cache: 'no-store' });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/json' },
    });
  } catch {
    return Response.json({ error: 'backend unavailable' }, { status: 502 });
  }
}
