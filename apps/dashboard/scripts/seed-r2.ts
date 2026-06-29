// Seeds the local object store (MinIO) with a sample hosted site so you can
// exercise the subdomain serving path before using the dashboard upload UI.
//
//   pnpm seed:r2   ->   http://test.localhost:8787  (site-server Worker)
//
// Run via the package script (loads env/.env.local). Talks to whatever
// STORAGE_ENDPOINT points at — MinIO for local dev. Refuses to run without a
// path-style/local endpoint so it can't touch a real R2 bucket by accident.
import {
  CreateBucketCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';

const endpoint = process.env.STORAGE_ENDPOINT;
const bucketName = process.env.STORAGE_BUCKET ?? 'previews';
const siteId = process.env.SEED_SITE_ID ?? 'test';

if (!endpoint || process.env.STORAGE_FORCE_PATH_STYLE !== 'true') {
  console.error(
    'Refusing to seed: STORAGE_ENDPOINT must be set and STORAGE_FORCE_PATH_STYLE=true. ' +
      'This script is for the local MinIO store only — it must not run against real R2.'
  );
  process.exit(1);
}

const s3 = new S3Client({
  endpoint,
  region: process.env.STORAGE_REGION ?? 'auto',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? 'previews',
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? 'previews-secret',
  },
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
       <p>This sample site is served by the <code>site-server</code> Worker straight
       from the object store at <code>${siteId}/index.html</code>.</p>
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
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
    console.log(`Created bucket ${bucketName}…`);
  } catch (err) {
    // BucketAlreadyOwnedByYou / BucketAlreadyExists — fine, it's already there.
    if (!(err instanceof S3ServiceException) || !/BucketAlready/.test(err.name)) {
      throw err;
    }
  }

  for (const [name, { contentType, body }] of Object.entries(files)) {
    const key = `${siteId}/${name}`;
    await s3.send(
      new PutObjectCommand({ Bucket: bucketName, Key: key, Body: body, ContentType: contentType })
    );
    console.log(`  uploaded ${key}`);
  }

  console.log(`\nSeeded site "${siteId}". Open: http://${siteId}.localhost:8787`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
