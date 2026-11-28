const http = require('node:http');

function createServer(env = process.env.APP_ENV || 'local') {
  return http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/health') {
      res.end(JSON.stringify({ status: 'ok' }));
    } else if (req.url === '/api/hello') {
      res.end(JSON.stringify({ message: 'Hello from backend', env }));
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'not found' }));
    }
  });
}

module.exports = { createServer };
