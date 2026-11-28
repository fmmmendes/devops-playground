const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/app');

function get(server, path) {
  return fetch(`http://127.0.0.1:${server.address().port}${path}`);
}

test('health and hello endpoints', async (t) => {
  const server = createServer('test').listen(0);
  t.after(() => server.close());

  const health = await get(server, '/health');
  assert.strictEqual(health.status, 200);

  const hello = await (await get(server, '/api/hello')).json();
  assert.deepStrictEqual(hello, { message: 'Hello from backend', env: 'test' });

  assert.strictEqual((await get(server, '/nope')).status, 404);
});
