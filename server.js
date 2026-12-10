const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

// Prevent serving server/config files over HTTP
const BLOCKED_PATHS = /^\/(server\.js|package(-lock)?\.json|metadata\.json|node_modules(\/|$)|\.)/i;

app.use((req, res, next) => {
  if (BLOCKED_PATHS.test(req.path)) {
    return res.status(404).end();
  }
  next();
});

app.use(
  express.static(ROOT_DIR, {
    extensions: ['html'],
    setHeaders(res, filePath) {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
      if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.get('*', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
