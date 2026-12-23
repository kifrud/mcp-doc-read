import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import * as z from 'zod/v4'
import {
  DocError,
  listDocuments,
  readDocument,
  searchDocuments,
} from './document.js'

const DEFAULT_MAX_FILES_LIST = 200
const MAX_LINES_FILE = 2000
const DEFAULT_LINES_FILE = 500

const MAX_SEARCH_QUERY = 200
const MAX_SEARCH_LIMIT = 100
const DEFAULT_SEARCH_LIMIT = 20

async function execute(fn: () => Promise<unknown>) {
  try {
    const res = await fn()
    const text = typeof res === 'string' ? res : JSON.stringify(res, null, 2)
    return {
      content: [{ type: 'text' as const, text }],
    }
  } catch (err) {
    console.error(err)
    const msg = err instanceof DocError ? err.message : 'Internal server error'
    return {
      content: [{ type: 'text' as const, text: msg }],
      isError: true,
    }
  }
}

const relativePath = z
  .string()
  .min(1)
  .max(500)
  .refine(p => !p.includes('\0'), 'Invalid characters in path')

function createServer() {
  const server = new McpServer({ name: 'docs-serv', version: '0.0.0' })

  server.registerTool(
    'list_documents',
    {
      description: 'List documents',
      inputSchema: z.object({
        folder: relativePath.default('.'),
        offset: z.number().int().min(0).default(0),
        limit: z
          .number()
          .int()
          .min(1)
          .max(DEFAULT_MAX_FILES_LIST)
          .default(DEFAULT_MAX_FILES_LIST),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ folder, offset, limit }) =>
      execute(async () => {
        const all = await listDocuments(folder)
        return {
          total: all.length,
          documents: all.slice(offset, offset + limit),
        }
      })
  )

  server.registerTool(
    'read_document',
    {
      description: 'Read document',
      inputSchema: z.object({
        path: relativePath,
        startLine: z.number().int().min(1).default(1),
        maxLines: z
          .number()
          .int()
          .min(1)
          .max(MAX_LINES_FILE)
          .default(DEFAULT_LINES_FILE),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ path, startLine, maxLines }) =>
      execute(async () => {
        const res = await readDocument(path)
        const lines = res.split('\n')

        const part = lines.slice(startLine - 1, startLine - 1 + maxLines)
        const end = startLine - 1 + part.length

        const rest =
          end < lines.length
            ? `\n[more: call again with startLine=${end + 1}]`
            : ''
        return part.join('\n') + rest
      })
  )

  server.registerTool(
    'search_documents',
    {
      description:
        'Case insensitive text search over document names and contents',
      inputSchema: z.object({
        query: z.string().trim().min(2).max(MAX_SEARCH_QUERY),
        limit: z
          .number()
          .int()
          .min(1)
          .max(MAX_SEARCH_LIMIT)
          .default(DEFAULT_SEARCH_LIMIT),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ query, limit }) => execute(() => searchDocuments(query, limit))
  )

  return server
}

serveStdio(createServer, {
  onerror: error => console.error('MCP Server error:', error),
})
console.error('MCP Server running on stdio')
