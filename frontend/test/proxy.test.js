const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

// The route handler is an ES module using the web fetch API; load it via dynamic import.
test('proxy route forwards /api/<path> to BACKEND_URL', async (t) => {
  const backend = http
    .createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ path: req.url }));
    })
    .listen(0);
  t.after(() => backend.close());
  process.env.BACKEND_URL = `http://127.0.0.1:${backend.address().port}`;

  const { GET } = await import('../app/api/[...path]/route.js');
  const res = await GET(new Request('http://x/api/hello'), { params: Promise.resolve({ path: ['hello'] }) });
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { path: '/api/hello' });
});

test('proxy route returns 502 when the backend is down', async () => {
  process.env.BACKEND_URL = 'http://127.0.0.1:1';
  const { GET } = await import('../app/api/[...path]/route.js');
  const res = await GET(new Request('http://x/api/hello'), { params: Promise.resolve({ path: ['hello'] }) });
  assert.strictEqual(res.status, 502);
});
