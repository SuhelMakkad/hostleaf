import { PropsWithChildren, Suspense } from 'react';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'MCP server' });

const MCPLayout = ({ children }: PropsWithChildren) => {
  return <Suspense>{children}</Suspense>;
};

export default MCPLayout;
