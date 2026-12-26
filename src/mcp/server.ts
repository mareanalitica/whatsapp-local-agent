// MCP server exposing the same registered tools the LangGraph agent
// uses. One registry, two consumers: the WhatsApp agent and any
// MCP client. Tool definitions stay in tools.config.json.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { executeTool, listTools } from '../tools/registry.js';

const server = new McpServer({
  name: 'whatsapp-local-agent-tools',
  version: '0.1.0',
});

for (const tool of listTools()) {
  server.registerTool(
    tool.name,
    {
      description: tool.description,
      inputSchema: { args: z.record(z.unknown()).optional() },
    },
    async ({ args }) => {
      const result = await executeTool(tool.name, args ?? {});
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result) }],
      };
    },
  );
}

await server.connect(new StdioServerTransport());
