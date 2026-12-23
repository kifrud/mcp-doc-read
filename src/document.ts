import { readdir, realpath, open, stat } from 'fs/promises'
import path from 'path'

export class DocError extends Error {}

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

const MAX_BYTES = 1024 * 1024

async function resolveSafe(relative: string) {
  const root = await realpath(ROOT)
  let full: string
  try {
    full = await realpath(path.resolve(root, relative))
  } catch {
    throw new DocError(`Not found: ${relative}`)
  }
  const rel = path.relative(root, full)
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) {
    throw new DocError('Access denied')
  }
  return full
}

const allowed = (file: string) =>
  EXTENSIONS.has(path.extname(file).toLowerCase())

export async function listDocuments(folder = '.') {
  const root = await realpath(ROOT)
  const start = await resolveSafe(folder)

  if (!(await stat(start)).isDirectory())
    throw new DocError(`Not a folder: ${folder}`)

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
  const hidden = path
    .relative(await realpath(ROOT), full)
    .split(path.sep)
    .some(p => p.startsWith('.'))

  if (hidden || !allowed(full))
    throw new DocError('File type or hidden file not allowed')
  if (!(await stat(full)).isFile())
    throw new DocError(`Not a file: ${relative}`)

  const handle = await open(full, 'r')

  try {
    const { size } = await handle.stat()
    if (size > MAX_BYTES)
      throw new DocError(`File too large (${size} bytes, max ${MAX_BYTES})`)
    const text = await handle.readFile('utf-8')
    if (text.includes('\0')) throw new DocError('Binary file rejected')
    return text
  } finally {
    await handle.close()
  }
}

interface Match {
  path: string
  line: number
  text: string
}

export async function searchDocuments(query: string, limit: number) {
  const q = query.toLowerCase()
  const matches: Match[] = []

  const skipped: string[] = []

  for (const file of await listDocuments()) {
    let res = ''
    try {
      res = await readDocument(file)
    } catch {
      skipped.push(file)
    }

    if (file.toLowerCase().includes(q))
      matches.push({ path: file, line: 0, text: 'filename' })

    res.split('\n').forEach((text, i) => {
      if (text.toLowerCase().includes(q)) {
        matches.push({
          path: file,
          line: i + 1,
          text: text.trim().slice(0, 256),
        })
      }
    })
    if (matches.length >= limit) break
  }
  return { matches: matches.slice(0, limit), skipped }
}
