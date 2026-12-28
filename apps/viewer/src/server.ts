import { createServer, type Server } from 'node:http'

/** Khung server viewer: M05 thêm /preview/:projectId, M09 thêm /t/:slug */
export function createViewerServer(): Server {
  return createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    const found = (request.method === 'GET' || request.method === 'HEAD') && request.url === '/health'
    response.writeHead(found ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end(found ? 'ok' : 'Không tìm thấy')
  })
}
