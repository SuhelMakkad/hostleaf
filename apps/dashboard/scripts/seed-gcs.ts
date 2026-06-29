// Seeds the GCS emulator with a sample hosted site so you can exercise the
// subdomain serving path before the dashboard upload UI exists.
//
//   pnpm seed:gcs   ->   http://test.localhost:8080
//
// Run via the package script (loads env/.env.local). Talks to whatever
// GCS_API_ENDPOINT points at — the fake-gcs-server emulator for local dev.
import { Storage } from '@google-cloud/storage';

const apiEndpoint = process.env.GCS_API_ENDPOINT;
const bucketName = process.env.GCS_BUCKET ?? 'previews';
const projectId = process.env.GCS_PROJECT_ID ?? 'previews-local';
const siteId = process.env.SEED_SITE_ID ?? 'test';

if (!apiEndpoint) {
  console.error(
    'Refusing to seed: GCS_API_ENDPOINT is not set. This script is for the ' +
      'local emulator only — it must not run against real GCS.'
  );
  process.exit(1);
}

const storage = new Storage({
  apiEndpoint,
  projectId,
  useAuthWithCustomEndpoint: false,
});

const page = (title: string, body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 40rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.6; }
      code { background: #f3f3f3; padding: 0.1rem 0.3rem; border-radius: 4px; }
    </style>
  </head>
  <body>${body}</body>
</html>
`;

const files: Record<string, { contentType: string; body: string }> = {
  'index.html': {
    contentType: 'text/html',
    body: page(
      'Previews — sample site',
      `<h1>It works 🎉</h1>
       <p>This sample site is served by <code>site-server</code> straight from
       the GCS emulator at <code>${siteId}/index.html</code>.</p>
       <p>Relative links resolve under the same prefix:
       <a href="/about.html">/about.html</a>.</p>`
    ),
  },
  'about.html': {
    contentType: 'text/html',
    body: page(
      'About — sample site',
      `<h1>Second page</h1>
       <p>Multi-page sites work because every path maps to
       <code>${bucketName}/${siteId}/&lt;path&gt;</code>.</p>
       <p><a href="/">← back home</a></p>`
    ),
  },
  '404.html': {
    contentType: 'text/html',
    body: page('Not found', `<h1>404</h1><p>No such page in this site.</p>`),
  },
};

async function main() {
  const bucket = storage.bucket(bucketName);
  const [exists] = await bucket.exists();
  if (!exists) {
    console.log(`Creating bucket ${bucketName}…`);
    await storage.createBucket(bucketName);
  }

  for (const [name, { contentType, body }] of Object.entries(files)) {
    const object = `${siteId}/${name}`;
    await bucket.file(object).save(body, { resumable: false, metadata: { contentType } });
    console.log(`  uploaded ${object}`);
  }

  console.log(`\nSeeded site "${siteId}". Open: http://${siteId}.localhost:8080`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
