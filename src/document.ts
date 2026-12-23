import { readdir, realpath, open } from 'fs/promises'
import path from 'path'

const ROOT = path.resolve(process.env.DOCS_ROOT ?? '/docs')
const EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.json',
  '.csv',
  '.log',
  '.yaml',
  '.yml',
])

async function resolveSafe(relative: string) {
  const root = await realpath(ROOT)
  let full: string
  try {
    full = await realpath(path.resolve(root, relative))
  } catch {
    throw new Error(`Not found: ${relative}`)
  }
  const rel = path.relative(root, full)
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) {
    throw new Error('Access denied')
  }
  return full
}

const allowed = (file: string) =>
  EXTENSIONS.has(path.extname(file).toLowerCase())

export async function listDocuments(folder = '.') {
  const root = await realpath(ROOT)
  const start = await resolveSafe(folder)

  const found: string[] = []
  async function rec(dir: string) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) await rec(full)
      else if (entry.isFile() && allowed(entry.name))
        found.push(path.relative(root, full))
    }
  }

  await rec(start)
  return found.sort()
}

export async function readDocument(relative: string) {
  const full = await resolveSafe(relative)

  const handle = await open(full, 'r')

  try {
    const text = await handle.readFile('utf-8')
    return text
  } finally {
    await handle.close()
  }
}
