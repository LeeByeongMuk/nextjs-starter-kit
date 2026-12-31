/** 독립 Admin에 선택적으로 포함하는 로컬 MCP 서버와 호스트. */
export const mcpFiles = [
  'mcp/README.md',
  'mcp/View.tsx',
  'mcp/buildPage.ts',
  'mcp/host.css',
  'mcp/host.ts',
  'mcp/preview.ts',
  'mcp/server.ts',
  'mcp/test.ts',
  'mcp/tools.ts',
  'mcp/tsconfig.json',
  'mcp/view.css',
];

export const mcpPackages = [
  '@modelcontextprotocol/client',
  '@modelcontextprotocol/core',
  '@modelcontextprotocol/ext-apps',
  '@modelcontextprotocol/server',
];

export const mcpScripts = {
  'mcp:serve': 'node mcp/server.ts',
  'mcp:host': 'node mcp/preview.ts',
  'test:mcp': 'tsc -p mcp && node --test mcp/test.ts',
};
