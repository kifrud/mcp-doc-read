# mcp-serv

An MCP server that lets an AI client list, search and read text documents from one folder. The folder is mounted read-only into a Docker container, and the server talks over stdio.

## Requirements

- Docker Desktop
- Claude Desktop (or another MCP client)
- Node.js, only for local development and the Inspector

## Quick start (Windows)

Build the image:

```powershell
docker build --pull -t docs-mcp .
```

In Claude Desktop, open Settings → Developer → Edit Config and add:

```json
{
  "mcpServers": {
    "docs": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "--network", "none",
               "-v", "D:\\mcp-docs:/docs:ro", "docs-mcp"]
    }
  }
}
```

Quit Claude Desktop from the system tray and reopen it.

## Tools

| Tool | Arguments (default, limit) |
|---|---|
| `list_documents` | `folder` (`.`), `offset` (0), `limit` (200, max 200) |
| `search_documents` | `query` (2–200 characters), `limit` (20, max 100) |
| `read_document` | `path`, `startLine` (1), `maxLines` (500, max 2000) |

Paths are relative to the documents folder, and `folder` can be up to 500 characters.

### Search results

- Matching ignores case and covers filenames and file contents.
- Each match has `path`, `line` and `text` (up to 256 characters). `line` is 0 for a filename match.
- Files that can't be read (too large or binary) are returned under `skipped`.
- Search stops once it has enough matches, so `skipped` may not cover every file.

## Rules

- Readable types: `.txt`, `.md`, `.json`, `.csv`, `.log`, `.yaml`, `.yml`
- Maximum file size: 1 MB
- Hidden files and symlinks are not listed
- Paths that resolve outside the folder are rejected
- Binary files (containing null bytes) are rejected

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `DOCS_ROOT` | `/docs` in Docker | Folder the server reads |

## Development

```powershell
npm install
npm run build
npx @modelcontextprotocol/inspector docker run -i --rm -v "D:\mcp-docs:/docs:ro" docs-mcp
```

Rebuild the image after code changes. Document changes need no rebuild.

Log with `console.error` only, because stdout carries the protocol.

## Layout

- `src/index.ts`: tool definitions, input validation, error handling
- `src/documents.ts`: filesystem access, safety checks and `DocError`

## Troubleshooting

- Logs: `%APPDATA%\Claude\logs\mcp*.log`
- Check the mount: `docker run --rm -v "D:\mcp-docs:/docs:ro" --entrypoint ls docs-mcp -R /docs`
