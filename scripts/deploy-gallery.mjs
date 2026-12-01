import { readFile, writeFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

// Firebase requires assets to be inside its deployment root. Keep that root
// outside the app repository, together with the local asset staging copy.
const root = fileURLToPath(new URL('../', import.meta.url))
const config = JSON.parse(await readFile(path.join(root, 'firebase.gallery.json'), 'utf8'))
const assets = path.resolve(root, config.hosting.public)
await access(path.join(assets, 'index.json'))
config.hosting.public = '.'
config.hosting.ignore = ['firebase.json', ...config.hosting.ignore]
const configPath = path.join(assets, 'firebase.json')
await writeFile(configPath, JSON.stringify(config, null, 2))
const result = spawnSync('npx', [
  '--yes', '--package', 'firebase-tools', 'firebase', 'deploy',
  '--only', 'hosting', '--config', configPath,
  '--project', 'bookmarks-cce91', '--non-interactive',
], { cwd: assets, stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
