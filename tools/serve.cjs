'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const stream = require('node:stream');
const root = fs.realpathSync(path.join(__dirname, '..', 'dist'));
const host = '127.0.0.1';
const rawPort = process.argv[2] ?? process.env.PORT ?? '8000';
const port = Number(rawPort);
if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
  console.error('Cổng phải là số nguyên từ 1 đến 65535.');
  process.exit(1);
}
const mime = new Map(Object.entries({
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.png':'image/png', '.webp':'image/webp', '.glb':'model/gltf-binary',
  '.wav':'audio/wav', '.mp3':'audio/mpeg', '.txt':'text/plain; charset=utf-8'
}));
function inside(file) {
  const relative = path.relative(root, file);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}
const server = http.createServer(async (req, res) => {
  const send = (status, message, extra = {}) => {
    res.writeHead(status, {'Content-Type':'text/plain; charset=utf-8', ...extra});
    res.end(req.method === 'HEAD' ? undefined : message);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(405, 'Chỉ hỗ trợ GET và HEAD.', {Allow:'GET, HEAD'}); return;
  }
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://' + host).pathname); }
  catch { send(400, 'Đường dẫn không hợp lệ.'); return; }
  if (pathname.includes('\0') || pathname.includes('\\') || pathname.includes(':')) {
    send(400, 'Đường dẫn không hợp lệ.'); return;
  }
  let file = path.resolve(root, '.' + pathname);
  if (!inside(file)) { send(404, 'Không tìm thấy.'); return; }
  try {
    let info = await fs.promises.stat(file);
    if (info.isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(302,{Location:'/' + pathname.slice(1).split('/').map(encodeURIComponent).join('/') + '/'});
        res.end(); return;
      }
      file = path.join(file, 'index.html');
    }
    file = await fs.promises.realpath(file);
    if (!inside(file)) { send(404, 'Không tìm thấy.'); return; }
    info = await fs.promises.stat(file);
    if (!info.isFile()) { send(404, 'Không tìm thấy.'); return; }
    res.writeHead(200,{
      'Content-Type': mime.get(path.extname(file).toLowerCase()) || 'application/octet-stream',
      'Content-Length': info.size, 'Cache-Control': 'no-store', 'X-Content-Type-Options':'nosniff'
    });
    if (req.method === 'HEAD') res.end();
    else stream.pipeline(fs.createReadStream(file), res, () => {});
  } catch {
    if (!res.headersSent) send(404, 'Không tìm thấy.');
    else res.destroy();
  }
});
server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? 'Cổng đang bận. Thử: npm start -- 8080' : (err.code || 'Không thể khởi động máy chủ.'));
  process.exitCode = 1;
});
server.listen(port, host, () => console.log('Diệt Quỷ: Huyết Ấn → http://' + host + ':' + port + '/'));
