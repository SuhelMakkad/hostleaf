import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { AgentSetup } from '@/modules/marketing/pages/landing/_components/agent-setup';
import { MCP_URL } from '@/modules/marketing/pages/landing/content';
import { mcpPage, mcpToolGroups } from '@/modules/marketing/pages/mcp/content';

/**
 * In-dashboard reference for connecting an AI agent to Hostleaf over MCP.
 * Reuses the landing-page agent setup tabs and adds the live endpoint, the auth
 * model, and the full catalog of tools the agent gets. Static — no data fetch.
 */
export function McpPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">{mcpPage.title}</h1>
        <p className="text-sm text-muted-foreground">{mcpPage.subtitle}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{mcpPage.connectTitle}</CardTitle>
          <CardDescription>{mcpPage.connectSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
            <span className="text-xs text-muted-foreground">Endpoint</span>
            <code className="font-mono text-sm break-all">{MCP_URL}</code>
          </div>
          <AgentSetup />
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">{mcpPage.toolsTitle}</CardTitle>
          <CardDescription>{mcpPage.toolsSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {mcpToolGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-3">
              <h3 className="font-mono text-xs tracking-widest text-primary uppercase">
                {group.title}
              </h3>
              <ul className="flex flex-col divide-y divide-border border-t border-border">
                {group.tools.map((tool) => (
                  <li
                    key={tool.id}
                    className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:gap-4"
                  >
                    <code className="shrink-0 font-mono text-sm text-foreground sm:w-44">
                      {tool.id}
                    </code>
                    <span className="text-sm text-muted-foreground">{tool.summary}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            {mcpPage.auth}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
