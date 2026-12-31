import { createServer } from 'node:http';
import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The page itself does not need this helper. It supplies Make's dev and build commands.
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};
const siteFiles = ['index.html', 'css', 'js', 'public/assets'];

async function build() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  for (const path of siteFiles) {
    await cp(resolve(root, path), resolve(dist, path), { recursive: true });
  }
}

async function verify() {
  await build();
  const html = await readFile(resolve(dist, 'index.html'), 'utf8');
  const css = await readFile(resolve(dist, 'css/styles.css'), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate HTML IDs');
  for (const match of html.matchAll(/\bhref="#([^"]+)"/g)) {
    if (!ids.includes(match[1])) throw new Error(`Missing anchor: ${match[1]}`);
  }
  const assets = new Set([
    ...[...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]),
    ...[...css.matchAll(/url\("\.\.\/([^"]+)"\)/g)].map((match) => match[1]),
  ]);
  for (const path of assets) {
    const file = resolve(dist, path);
    if (!(await stat(file)).size) throw new Error(`Empty file: ${path}`);
    if (path.endsWith('.webp')) {
      const bytes = await readFile(file);
      if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
        throw new Error(`Not a WebP image: ${path}`);
      }
    }
  }
  console.log(`Static build verified: ${assets.size} local files and all internal links.`);
}

function serve(directory) {
  const host = process.env.FIGMA_DEV_SERVER_HOST || '0.0.0.0';
  const port = Number(process.env.PORT || 8443);
  createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const urlPath = (request.url || '/').split('?')[0];
    const path = urlPath === '/' ? 'index.html' : urlPath.slice(1);
    if (!/^((index\.html)|(css\/[a-z0-9-]+\.css)|(js\/[a-z0-9-]+\.js)|(public\/assets\/[a-z0-9-]+\.(webp|svg)))$/.test(path)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const bytes = await readFile(resolve(directory, path));
      response.writeHead(200, {
        'Content-Type': mimeTypes[extname(path)],
        'Content-Length': bytes.length,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      }).end(request.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  }).listen(port, host, () => {
    console.log(`Static site ready at http://localhost:${port}/`);
  });
}

switch (process.argv[2]) {
  case 'serve': serve(root); break;
  case 'preview': serve(dist); break;
  case 'build': await build(); break;
  case 'verify': await verify(); break;
  default: throw new Error('Expected serve, preview, build, or verify');
}
