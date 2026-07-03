import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Emit a self-contained .next/standalone bundle for the Docker image.
  output: 'standalone',
  // pnpm monorepo: trace from the repo root so the workspace-hoisted
  // node_modules are included in the standalone output.
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // Transpile the shared workspace packages, which ship raw TS/TSX source.
  transpilePackages: ['@workspace/ui', '@workspace/emails'],
};

export default nextConfig;
