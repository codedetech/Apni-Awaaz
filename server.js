/*
 * Apni Awaaz server: serves the static app and POST /narration (espeak-ng speech fallback).
 * No dependencies, no API keys, no data stored on the server.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8'
};
// espeak-ng voices per app language. Hinglish is Roman script, so the English voice reads it most intelligibly.
const VOICES = { en: 'en', bn: 'bn', hi: 'hi', hinglish: 'en' };
const MAX_TEXT = 1500;

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function narration(req, res) {
  let raw = '';
  let done = false;
  const finish = (...args) => { if (!done) { done = true; send(res, ...args); } };
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 20000) { finish(413, { error: 'too-large' }); req.destroy(); }
  });
  req.on('end', () => {
    if (done) return;
    let payload;
    try { payload = JSON.parse(raw); } catch (e) { return finish(400, { error: 'invalid-json' }); }
    const text = String(payload.text || '').slice(0, MAX_TEXT).trim();
    const voice = VOICES[payload.lang];
    if (!text) return finish(400, { error: 'empty-text' });
    if (!voice) return finish(400, { error: 'unsupported-language' });

    // Arguments are passed as an array (no shell), and text goes through stdin, so user text cannot run commands.
    const proc = spawn('espeak-ng', ['-v', voice, '-s', '145', '--stdout', '--stdin'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const chunks = [];
    proc.on('error', () => finish(503, { error: 'narration-unavailable' }));
    proc.stdout.on('data', (c) => chunks.push(c));
    proc.on('close', (code) => {
      if (code === 0 && chunks.length) finish(200, Buffer.concat(chunks), 'audio/wav');
      else finish(503, { error: 'narration-failed' });
    });
    proc.stdin.on('error', () => {});
    proc.stdin.end(text);
  });
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.normalize(path.join(PUBLIC, urlPath === '/' ? 'index.html' : urlPath));
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'not-found' });
    send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/narration') return narration(req, res);
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res);
  send(res, 405, { error: 'method-not-allowed' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Apni Awaaz running at http://localhost:${PORT}`));
}
module.exports = server;
