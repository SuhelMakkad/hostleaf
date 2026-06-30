import { PropsWithChildren } from 'react';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'MCP server' });

const MCPLayout = ({ children }: PropsWithChildren) => {
  return children;
};

export default MCPLayout;
