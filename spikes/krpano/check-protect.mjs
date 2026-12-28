// Kiểm đúng bộ cờ dùng cho production: viewer không được chạy khi tải về máy cá nhân. Chạy sau build.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { OUT, TOOLS } from './lib/paths.mjs'
import { start } from './server.mjs'

execFileSync(TOOLS, ['protect', `-o=${join(OUT, 'viewer/publish.js')}`, '-domain=allowed.test', '-nolu', '-noex'])
const server = await start(8777)
const browser = await puppeteer.launch({ headless: true,
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  // IP mạng LAN và tên máy được trỏ về server để giả lập người tải tour tự dựng web server
  args: ['--host-resolver-rules=MAP *.test 127.0.0.1, MAP 192.168.77.5 127.0.0.1, MAP 10.1.2.3 127.0.0.1, MAP my-pc 127.0.0.1, MAP my-pc.local 127.0.0.1'] })

async function open(host, encrypted) {
  const page = await browser.newPage()
  if (encrypted) {
    await page.setRequestInterception(true)
    page.on('request', (r) => new URL(r.url()).pathname === '/tour.xml'
      ? r.respond({ contentType: 'text/xml', body: readFileSync(join(OUT, 'tour.private.xml')) }) : r.continue())
  }
  let result
  try {
    await page.goto(`http://${host}:8777/?viewer=publish`)
    await new Promise((ok) => setTimeout(ok, 3000))
    result = await page.evaluate(() => window.krpano?.get('xml.scene')
      ?? document.body.innerText.match(/FATAL ERROR:\s*([^\n]+)/)?.[1] ?? 'không chạy')
  } catch (e) { result = `không mở được: ${e.message.split(' at ')[0]}` }
  await page.close()
  return result
}

for (const host of ['allowed.test', 'other.test', 'localhost', '127.0.0.1', '192.168.77.5', '10.1.2.3', 'my-pc', 'my-pc.local']) {
  console.log(host.padEnd(16), await open(host, false))
}
console.log('allowed.test + XML mã hóa riêng', await open('allowed.test', true))
await browser.close()
server.close()
