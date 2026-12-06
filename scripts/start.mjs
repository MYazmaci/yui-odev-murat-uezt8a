import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const baseUrl = 'http://127.0.0.1:8080';
const compose = ['compose', '-f', 'docker-compose.release.yml'];
const noOpen = process.argv.includes('--no-open');

// Docker komutunu çalıştırır; başarısız adımda başlangıcı durdurur.
function docker(args, { capture = false, message = 'Docker command failed.' } = {}) {
  const result = spawnSync('docker', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${message}${result.error ? ` (${result.error.message})` : ''}`);
  }
  return result.stdout?.trim();
}

// Gerçek HTTP cevabını ve gerekirse içeriğini kontrol eder.
async function check(path, validate, asJson = false) {
  const response = await fetch(`${baseUrl}${path}`, {
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const body = asJson ? await response.json() : await response.text();
  if (!validate(body)) throw new Error(`${path}: unexpected response`);
  console.log(`  [OK] ${path}`);
  return body;
}

// Chrome varsa onu, yoksa sistemin varsayılan tarayıcısını açar.
async function openBrowser() {
  if (noOpen) return;
  const url = `${baseUrl}/`;
  const commands = process.platform === 'darwin'
    ? [['open', ['-a', 'Google Chrome', url]], ['open', [url]]]
    : process.platform === 'win32'
      ? [
          ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Start-Process -FilePath 'chrome.exe' -ArgumentList '${url}' -ErrorAction Stop`]],
          ['rundll32.exe', ['url.dll,FileProtocolHandler', url]],
        ]
      : [
          ['google-chrome', [url]],
          ['google-chrome-stable', [url]],
          ['xdg-open', [url]],
        ];
  for (const [command, args] of commands) {
    // Linux Chrome uzun ömürlü bir process olabilir; başlatıcı onu beklemez.
    if (process.platform === 'linux' && command.startsWith('google-chrome')) {
      const launched = await new Promise(resolve => {
        const child = spawn(command, args, { detached: true, stdio: 'ignore' });
        child.once('error', () => resolve(false));
        child.once('spawn', () => { child.unref(); resolve(true); });
      });
      if (launched) return;
      continue;
    }
    const result = spawnSync(command, args, { stdio: 'ignore', timeout: 8000 });
    if (!result.error && result.status === 0) return;
  }
  console.warn(`Browser could not be opened automatically. Open ${url} manually.`);
}

// Servisler ve API kontrolleri başarılı olmadan tarayıcıyı açmaz.
async function main() {
  console.log(`\nYUI DataFlow v${version} — local release\n`);
  console.log('[1/4] Checking Docker and Compose...');
  docker(['info', '--format', '{{.ServerVersion}}'], {
    capture: true,
    message: 'Docker is unavailable. Install Docker Desktop/Engine and start it, then retry npm start.',
  });
  docker(['compose', 'version'], { message: 'Docker Compose v2 is required.' });
  docker([...compose, 'config', '--quiet']);

  console.log('\n[2/4] Building and starting PostgreSQL, Redis, API/worker and frontend...');
  docker([...compose, 'up', '-d', '--build', '--wait', '--wait-timeout', '180'], {
    message: 'Release startup failed. Check port 8080, Docker resources and service logs.',
  });
  docker([...compose, 'ps']);

  console.log('\n[3/4] Checking HTTP endpoints...');
  await check('/healthz', body => body.trim() === 'ok');
  await check('/api/health', body => body.status === 'ok' && body.application === 'YUI DataFlow' && body.version === version, true);
  await check('/api/health/ready', body => body.status === 'ok' && body.services?.postgres === 'up' && body.services?.redis === 'up', true);
  await check('/api/imports/statistics', body => ['totalImports', 'activeImports', 'processedRows', 'successRows', 'errorRows', 'duplicateRows'].every(key => Number.isSafeInteger(body[key]) && body[key] >= 0), true);
  const dashboard = await check('/', body => body.includes('id="root"') && body.includes('YUI DataFlow'));
  const asset = dashboard.match(/<script\b[^>]*\bsrc="(\/assets\/[^"\s]+\.js)"/i)?.[1];
  if (!asset) throw new Error('Dashboard JavaScript asset not found.');
  await check(asset, body => body.length > 0 && !body.trimStart().startsWith('<'));
  await check('/documentation', body => body.includes('id="root"'));

  // Release ayarı Swagger'ı bilinçli olarak kapatmışsa kontrolleri atlar.
  const swaggerEnabled = docker([...compose, 'exec', '-T', 'backend', 'printenv', 'SWAGGER_ENABLED'], { capture: true });
  if (swaggerEnabled === 'true') {
    for (const lang of ['en', 'tr']) {
      await check(`/api/docs/${lang}/`, body => body.includes('swagger-ui'));
      await check(`/api/docs/${lang}/openapi.json`, body => body.info?.version === version && !!body.paths?.['/imports/upload'] && !!body.components?.schemas, true);
    }
  } else if (swaggerEnabled === 'false') {
    console.log('  [SKIP] Swagger explicitly disabled by release configuration.');
  } else {
    throw new Error('Unexpected SWAGGER_ENABLED value in backend container.');
  }

  console.log(`\n[4/4] YUI DataFlow is ready: ${baseUrl}/`);
  console.log('Stop: npm stop | Logs: npm run logs');
  await openBrowser();
}

main().catch(error => {
  console.error(`\n[FAILED] ${error.message}`);
  console.error('Browser not opened. Inspect: npm run logs');
  process.exitCode = 1;
});
