import { cp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = fileURLToPath(new URL('web/', import.meta.url)).replace(/\/$/, '');
const staging = target + '.staging';
await rm(staging, { recursive: true, force: true });

try {
  const entries = await readdir(root, { withFileTypes: true });
  const webFiles = entries.filter(entry =>
    entry.isFile() && /\.(html|js|css|webmanifest)$/.test(entry.name)
  );
  await Promise.all([...webFiles.map(entry => entry.name), 'assets', 'ui'].map(name =>
    cp(join(root, name), join(staging, name), { recursive: true })
  ));
  const configPath = join(staging, 'supabase-config.js');
  const config = await readFile(configPath, 'utf8');
  await writeFile(configPath, config + `
window.BATTLE_PICZ_SUPABASE.authProviders = {};
window.BATTLE_PICZ_SUPABASE.shareOrigin = 'https://pic-rivals.vercel.app';
`);
  const entry = join(staging, 'index.html');
  const html = await readFile(entry, 'utf8');
  await writeFile(entry, html.replace('</head>', `  <style>
    .welcome-auth[data-provider], .welcome-more,
    .settings-link-buttons, .settings-google-signin, .settings-link-status { display: none !important; }
  </style>
</head>`));
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);
} finally {
  await rm(staging, { recursive: true, force: true });
}
