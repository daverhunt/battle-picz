import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = fileURLToPath(new URL('web/', import.meta.url)).replace(/\/$/, '');
const staging = target + '.staging';
const configFile = new URL('capacitor.config.json', import.meta.url);
const {appId} = JSON.parse(await readFile(configFile, 'utf8'));
const supported = ['apple', 'google', 'email', 'facebook', 'twitter'];
const providers = (process.env.PIC_RIVALS_IOS_AUTH_PROVIDERS || '').split(',').map(value => value.trim()).filter(Boolean);
if (providers.some(provider => !supported.includes(provider))) throw new Error('Unknown iOS sign-in provider');
const authProviders = Object.fromEntries(providers.map(provider => [provider, true]));
await rm(staging, { recursive: true, force: true });

try {
  const entries = await readdir(root, { withFileTypes: true });
  const webFiles = entries.filter(entry =>
    entry.isFile() && /\.(html|js|css|webmanifest)$/.test(entry.name)
  );
  await Promise.all([...webFiles.map(entry => entry.name), 'assets', 'ui'].map(name =>
    cp(join(root, name), join(staging, name), { recursive: true })
  ));
  const nativeCrypto = join(staging, 'native-crypto');
  await mkdir(nativeCrypto);
  await Promise.all(['sha2.js', '_md.js', '_u64.js', 'utils.js', 'LICENSE'].map(name =>
    cp(new URL('node_modules/@noble/hashes/' + name, import.meta.url), join(nativeCrypto, name))
  ));
  const configPath = join(staging, 'supabase-config.js');
  const config = await readFile(configPath, 'utf8');
  await writeFile(configPath, config + `
window.BATTLE_PICZ_SUPABASE.authProviders = ${JSON.stringify(authProviders)};
window.BATTLE_PICZ_SUPABASE.nativeAuthScheme = ${JSON.stringify(appId)};
window.BATTLE_PICZ_SUPABASE.shareOrigin = 'https://pic-rivals.vercel.app';
`);
  const entry = join(staging, 'index.html');
  const html = await readFile(entry, 'utf8');
  await writeFile(entry, html.replace('</head>', `  <style>
    .welcome-screen [hidden] { display: none !important; }
    .settings-account-linking, #game .matches-add-coins[hidden] { display: none !important; }
  </style>
</head>`));
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);
} finally {
  await rm(staging, { recursive: true, force: true });
}
