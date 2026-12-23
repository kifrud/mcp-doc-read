import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

async function execute(fn: () => Promise<unknown>) {
  try {
    const res = await fn();
  } catch (err) {
    console.error(err);
  }
}

function createServer() {
  const server = new McpServer({ name: "docs-serv", version: "0.0.0" });

  return server;
}

serveStdio(createServer, {
  onerror: (error) => console.error("MCP Server error:", error),
});
console.error("MCP Server running on stdio");
