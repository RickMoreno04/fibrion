import { mkdir, writeFile, access } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import world from 'world-atlas/land-50m.json' with { type: 'json' }
import sharp from 'sharp'

const cache = process.env.SOURCE_DIR ?? '.local/nasa'
await mkdir(cache, { recursive: true })
await mkdir('public/textures', { recursive: true })
const base = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/'
const sources = {
  day: 'images/bmng/bmng-topography/july/world.topo.200407.3x21600x10800.jpg',
  night: 'images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg',
  elevation: 'images/bmng/topography/gebco_08_rev_elev_21600x10800.jpg',
  cloud: 'content-feature/bluemarble/images/cloud_combined_2048.tif',
}
const land = feature(world, world.objects.land)
for (const [name, path] of Object.entries(sources)) {
  const file = cache + '/' + name + '.' + path.split('.').pop()
  try {
    await access(file)
  } catch {
    const response = await fetch(base + path)
    if (!response.ok) throw Error(response.status + ' ' + path)
    await writeFile(file, Buffer.from(await response.arrayBuffer()))
  }
  sources[name] = file
}
for (const k of [2, 4, 8]) {
  const width = k * 1024,
    height = width / 2
  const path = geoPath(
    geoEquirectangular()
      .scale(width / (2 * Math.PI))
      .translate([width / 2, height / 2]),
  )
  const water = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><path d="${path(land)}" fill="black" fill-rule="evenodd"/></svg>`,
  )
  for (const [name, file] of Object.entries({ ...sources, water })) {
    const out = 'public/textures/' + name + '-' + k + 'k',
      tmp = cache + '/' + name + '.png'
    const mask = name === 'elevation' || name === 'water'
    const color = name === 'day' || name === 'night'
    let layer = sharp(file).resize(width, height, { fit: 'fill' }).removeAlpha()
    if (name === 'cloud') {
      const alpha = await layer.greyscale().raw().toBuffer()
      layer = sharp({ create: { width, height, channels: 3, background: 'white' } }).joinChannel(alpha, {
        raw: { width, height, channels: 1 },
      })
    }
    if (mask) layer = layer.greyscale().toColourspace('b-w')
    await layer
      .clone()
      .webp({ quality: 87, alphaQuality: 85 })
      .toFile(out + '.webp')
    await layer.png().toFile(tmp)
    execFileSync(
      process.env.TOKTX || 'toktx',
      [
        '--t2',
        '--genmipmap',
        '--threads',
        '5',
        '--assign_oetf',
        color ? 'srgb' : 'linear',
        '--encode',
        ...(mask
          ? ['uastc', '--uastc_quality', '1', '--zcmp', '15']
          : ['etc1s', '--qlevel', '175', '--clevel', '1']),
        out + '.ktx2',
        tmp,
      ],
      { stdio: 'inherit' },
    )
    console.log(out)
  }
}
