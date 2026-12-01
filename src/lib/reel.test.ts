import { existsSync } from 'node:fs'
import path from 'node:path'
import { REEL } from './reel'

const PUBLIC = path.resolve(__dirname, '../../public')

describe('REEL', () => {
  const assets = REEL.flatMap((item) => item.assets.map((asset) => ({ item, asset })))

  it('has one to three assets per product', () => {
    for (const item of REEL) {
      expect(item.assets.length).toBeGreaterThanOrEqual(1)
      expect(item.assets.length).toBeLessThanOrEqual(3)
    }
  })

  it.each(assets)('$item.product $asset.src exists in public/ with alt text', ({ asset }) => {
    const files = asset.kind === 'video' ? [asset.src, asset.poster] : [asset.src]
    for (const file of files) {
      expect(file.startsWith('/reel/')).toBe(true)
      expect(existsSync(path.join(PUBLIC, file))).toBe(true)
    }
    expect(asset.alt.trim().length).toBeGreaterThan(20)
    expect(asset.caption.trim()).not.toBe('')
    expect(asset.width).toBeGreaterThan(0)
    expect(asset.height).toBeGreaterThan(0)
  })

  it('never names the private client', () => {
    expect(JSON.stringify(REEL)).not.toMatch(/advanced window/i)
  })
})
