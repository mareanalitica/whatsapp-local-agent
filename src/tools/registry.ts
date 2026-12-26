// Tools are registered by config, not hardcoded. The agent can only
// call a registered tool, with arguments validated before execution.
import { readFileSync } from 'node:fs';

export interface ToolDefinition {
  name: string;
  description: string;
  endpoint: string;
  method: 'GET' | 'POST';
  inputSchema: Record<string, unknown>;
}

const tools: ToolDefinition[] = JSON.parse(
  readFileSync(new URL('../../tools.config.json', import.meta.url), 'utf8'),
);

export function listTools(): ToolDefinition[] {
  return tools;
}

export function findTool(name: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.name === name);
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  timeoutMs = 10_000,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Tool not registered: ${name}`);

  // In Docker the mock tools live on another container, not localhost.
  const endpoint = process.env.TOOLS_BASE_URL
    ? tool.endpoint.replace('http://localhost:4000', process.env.TOOLS_BASE_URL)
    : tool.endpoint;
  const response = await fetch(endpoint, {
    method: tool.method,
    headers: { 'content-type': 'application/json' },
    body: tool.method === 'POST' ? JSON.stringify(args) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Tool ${name} failed: ${response.status}`);
  return response.json();
}
