// Sinh ảnh equirectangular giả lập (lưới kinh/vĩ độ + nhiễu) để không phải commit ảnh thật
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

export function writePano(file, width, base) {
  const height = width / 2
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let seed = 1
  for (let y = 0; y < height; y++) {
    let i = y * (width * 3 + 1) + 1
    for (let x = 0; x < width; x++) {
      const grid = x % (width / 24) < 6 || y % (height / 12) < 6
      seed = (seed * 48271) % 2147483647
      const noise = (seed % 24) - 12
      const shade = 1 - (y / height) * 0.6
      for (const c of base) raw[i++] = grid ? 255 : Math.max(0, Math.min(255, c * shade + noise))
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const head = Buffer.alloc(4); head.writeUInt32BE(data.length)
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(body))
    return Buffer.concat([head, body, tail])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2
  writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0)),
  ]))
}
