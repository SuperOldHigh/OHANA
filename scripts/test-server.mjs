import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' }
const root = resolve('dist')

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  const relative = path.replace(/^\/ohana\//, '/').replace(/^\//, '') || 'index.html'
  const file = resolve(root, relative)
  if (!file.startsWith(root + sep) || !await stat(file).then(item => item.isFile(), () => false)) {
    response.writeHead(404).end()
    return
  }
  response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(response)
}).listen(4174, '127.0.0.1')
