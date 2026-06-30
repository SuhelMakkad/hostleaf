// Copy + tool catalog for the in-dashboard "MCP server" page. No JSX so it stays
// importable anywhere. The catalog mirrors the tools registered in
// src/server/mcp/server.ts — keep it in sync when tools are added/removed.

export const mcpPage = {
  title: 'MCP server',
  subtitle:
    'Connect your AI agent to Hostleaf over MCP. Point it at the endpoint, sign in once, and it can create projects, push files, and manage sharing on your behalf.',
  connectTitle: 'Connect your agent',
  connectSubtitle: 'Pick your agent, paste the snippet, and authenticate when prompted.',
  toolsTitle: 'What your agent can do',
  toolsSubtitle: 'Every tool runs with the same permissions and plan limits as this dashboard.',
  auth: 'No API key to copy — your agent opens a browser to sign in on first use, using OAuth 2.1. Access and billing match your dashboard account.',
};

export type McpTool = {
  /** Tool id as exposed to the agent (matches server/mcp/server.ts). */
  id: string;
  /** One-line summary of what the tool does. */
  summary: string;
};

export type McpToolGroup = {
  title: string;
  tools: McpTool[];
};

// Grouped exactly as server.ts groups them: Projects / Visibility & sharing /
// Hosted files. Summaries condense the registered tool descriptions.
export const mcpToolGroups: McpToolGroup[] = [
  {
    title: 'Projects',
    tools: [
      {
        id: 'list_projects',
        summary: 'List your projects, optionally filtered by search or label.',
      },
      { id: 'get_project', summary: 'Fetch a single project and its labels by id.' },
      { id: 'check_subdomain', summary: 'Check whether a subdomain is valid and available.' },
      { id: 'create_project', summary: 'Create a new project (custom subdomain on paid plans).' },
      { id: 'update_subdomain', summary: "Rename a project's public subdomain (paid plans)." },
      { id: 'update_emoji', summary: "Set or clear a project's emoji icon." },
      { id: 'delete_project', summary: 'Permanently delete a project and all its files.' },
    ],
  },
  {
    title: 'Visibility & sharing',
    tools: [
      {
        id: 'set_visibility',
        summary: 'Make a project public, private, or shared (paid for private/shared).',
      },
      { id: 'list_shares', summary: 'List the emails a shared project is granted to.' },
      { id: 'add_share', summary: 'Grant a specific email view access to a shared project.' },
      { id: 'remove_share', summary: "Revoke an email's access to a shared project." },
    ],
  },
  {
    title: 'Hosted files',
    tools: [
      { id: 'list_files', summary: "List a project's files with path, size, and content type." },
      { id: 'read_file', summary: 'Read a text file (binary files return no content).' },
      { id: 'save_file', summary: 'Create or overwrite a text file with UTF-8 content.' },
      {
        id: 'create_upload_urls',
        summary: 'Get presigned URLs to upload files directly to storage.',
      },
      {
        id: 'purge_uploads',
        summary: 'Invalidate the edge cache so new uploads serve immediately.',
      },
      { id: 'upload_file', summary: 'Upload a single text or binary file in one call.' },
      { id: 'rename_file', summary: 'Move or rename a file within a project.' },
      { id: 'delete_file', summary: 'Delete a single file from a project.' },
    ],
  },
];
