// ?viewer=plain|domain|...  ?skin=classic|gold  ?xml=string|encrypted
const query = new URLSearchParams(location.search)
const viewer = query.get('viewer') ?? 'plain'
let skin = query.get('skin') ?? 'classic'
const status = (text) => { document.getElementById('status').textContent = text }
const log = (window.spike = { errors: [], ready: false, hotspots: 0 })

function makeDraggable(krpano, name) {
  const pano = document.getElementById('pano')
  const hs = () => krpano.get(`hotspot[${name}]`)
  // Gán hàm JS cho ondown: kéo theo con trỏ, giữ nguyên độ lệch giữa con trỏ và tâm hotspot
  krpano.set(`hotspot[${name}].ondown`, () => {
    const box = pano.getBoundingClientRect()
    const centre = krpano.spheretoscreen(hs().ath, hs().atv)
    let mouse = { x: krpano.get('mouse.x'), y: krpano.get('mouse.y') }
    const offset = { x: mouse.x - centre.x, y: mouse.y - centre.y }
    const move = (e) => { mouse = { x: e.clientX - box.left, y: e.clientY - box.top } }
    let frame = 0
    const tick = () => {
      const at = krpano.screentosphere(mouse.x - offset.x, mouse.y - offset.y)
      hs().ath = at.x
      hs().atv = at.y
      status(`${name}: ath=${at.x.toFixed(2)} atv=${at.y.toFixed(2)}`)
      frame = requestAnimationFrame(tick)
    }
    const up = () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', move, true)
      removeEventListener('pointerup', up, true)
    }
    addEventListener('pointermove', move, true)
    addEventListener('pointerup', up, true)
    tick()
  })
}

function addHotspot(krpano) {
  const name = `hs_dyn_${++log.hotspots}`
  krpano.call(`addhotspot(${name}); hotspot[${name}].loadstyle(skin_hotspot);`)
  krpano.set(`hotspot[${name}].onclick`, null)
  krpano.set(`hotspot[${name}].ath`, krpano.get('view.hlookat'))
  krpano.set(`hotspot[${name}].atv`, krpano.get('view.vlookat'))
  makeDraggable(krpano, name)
  return name
}

const script = document.createElement('script')
script.src = `viewer/${viewer}.js`
script.onerror = () => status('không nạp được viewer')
script.onload = () => {
  const fromString = query.get('xml') === 'string'
  embedpano({
    target: 'pano',
    xml: fromString ? null : `entry.xml?skin=${skin}`,
    passQueryParameters: false,
    consolelog: true,
    onerror: (message) => { log.errors.push(String(message)); status(message) },
    onready: async (krpano) => {
      window.krpano = krpano
      if (fromString) {
        const xml = await (await fetch(`entry.xml?skin=${skin}`)).text()
        krpano.actions.loadxml(xml)
      }
      log.addHotspot = () => addHotspot(krpano)
      log.ready = true
      status('sẵn sàng')
      for (const scene of ['scene_lobby', 'scene_pool']) {
        document.getElementById(scene).onclick = () => krpano.call(`loadscene(${scene}, null, MERGE, BLEND(0.5))`)
      }
      document.getElementById('add').onclick = () => addHotspot(krpano)
      // Đổi skin: nạp lại entry XML khác, tour.xml giữ nguyên, giữ góc nhìn hiện tại
      document.getElementById('skin').onclick = () => {
        skin = skin === 'classic' ? 'gold' : 'classic'
        const scene = krpano.get('xml.scene')
        const view = `view.hlookat=${krpano.get('view.hlookat')}&view.vlookat=${krpano.get('view.vlookat')}`
        // Layer keep="true" sống sót qua loadpano nên phải gỡ cây layer của skin cũ trước
        krpano.call(`removelayer(skin_bar, true); loadpano('entry.xml?skin=${skin}', null, REMOVESCENES, BLEND(0.3), loadscene(${scene}, ${view}, MERGE));`)
      }
    },
  })
}
document.head.append(script)
