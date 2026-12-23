import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import * as z from 'zod/v4'
import { DocError, listDocuments } from './document.js'
const DEFAULT_MAX_FILES_LIST = 200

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

  return server
}

serveStdio(createServer, {
  onerror: error => console.error('MCP Server error:', error),
})
console.error('MCP Server running on stdio')
