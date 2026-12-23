// Node 18+. Ключ создаётся для IP прокси RoyaleAPI: 45.79.218.79
// Ключ берётся только из переменной окружения. index.html лежит рядом.
const http = require('http');
const fs = require('fs');

const TOKEN = process.env.CR_API_TOKEN;
const API = 'https://proxy.royaleapi.dev/v1';
const cache = new Map();

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

async function cr(path) {
  const r = await fetch(API + path, {
    headers: { Authorization: `Bearer ${TOKEN}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Object.assign(new Error('API ' + r.status), { status: r.status });
  return r.json();
}

http.createServer(async (req, res) => {
  if (req.url === '/') {
    return fs.readFile(__dirname + '/index.html', (err, html) =>
      err ? send(res, 404, { error: 'Нет index.html' }) : send(res, 200, html, 'text/html'));
  }
  const m = req.url.match(/^\/api\/wrapped\/([0289PYLQGRJCUV]{3,12})$/);
  if (!m) return send(res, 404, { error: 'Не найдено' });
  if (!TOKEN) return send(res, 500, { error: 'Не задан CR_API_TOKEN' });

  const tag = m[1];
  const hit = cache.get(tag);
  if (hit && Date.now() - hit.at < 60000) return send(res, 200, hit.data);

  try {
    const [player, battles] = await Promise.all([
      cr(`/players/%23${tag}`),
      cr(`/players/%23${tag}/battlelog`),
    ]);
    const data = { isDemo: false, player, battles };
    cache.set(tag, { at: Date.now(), data });
    send(res, 200, data);
  } catch (e) {
    send(res, e.status === 404 ? 404 : 502, { error: 'Не удалось получить данные' });
  }
}).listen(process.env.PORT || 3000);
