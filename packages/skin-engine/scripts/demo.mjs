// Xem skin bằng trình duyệt: pnpm --filter @cms4vr/skin-engine build && pnpm --filter @cms4vr/skin-engine demo [cổng]
import { join } from 'node:path'
import engine from '../dist/index.js'
import { REPO, startDemo } from './demo-server.mjs'

const demo = await startDemo({ port: Number(process.argv[2] ?? 0) })
const minimal = engine.readSkinDir(join(REPO, 'skins/minimal-clean'))
const image = '00000000-0000-4000-8000-000000000001'
demo.add('minimal', { label: 'Minimal Clean, mặc định', skin: minimal })
demo.add('custom', {
  label: 'Minimal Clean, đổi màu, logo, vị trí thanh điều khiển bằng tham số', skin: minimal,
  params: { accent: '#F59E0B', surface: '#1F2937', text_color: '#F9FAFB', logo: image, control_position: 'bottom-left', panel_side: 'right', font: 'serif', radius: 4 },
})
demo.add('starter', { label: 'Skin mới tạo (khởi đầu trống)', skin: engine.starterSkin({ slug: 'starter', name: 'Starter' }) })
console.log(`✔ Mở ${demo.origin}  (Ctrl+C để dừng)`)
