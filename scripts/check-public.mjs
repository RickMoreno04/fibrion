// Scan the build output as well as testing the actual API responses.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
const root = process.argv[2] || '.next/static'
if (!existsSync(root)) throw Error('Run the production build before checking the client')
let scanned = 0
for (const path of await readdir(root, { recursive: true })) {
  if (!/\.(js|json|map|html|txt)$/.test(path)) continue
  const contents = await readFile(join(root, path), 'utf8')
  if (
    /seedTier|Amazon DynamoDB|AWS DataSync|Amazon SimpleDB|planet\.submission|PTP_SECRET/i.test(contents) ||
    path.includes('content/days')
  )
    throw Error('Check private game data in ' + path)
  scanned++
}
if (!scanned) throw Error('No client code found')
console.log('Checked', scanned, 'public assets for server-only content')
