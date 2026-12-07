import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const run = (command, args) => execFileSync(command, args, { cwd, stdio: 'inherit' });
if (process.platform !== 'darwin') {
  throw new Error('Preparing the Xcode project requires macOS with Xcode installed.');
}

const cli = './node_modules/.bin/cap';
if (!existsSync(new URL('ios/App/App.xcodeproj/', import.meta.url))) {
  run(cli, ['add', 'ios', '--packagemanager', 'SPM']);
}
run(cli, ['sync', 'ios']);
run('sips', ['-z', '1024', '1024', '../../assets/app-icon-512.png', '--out',
  'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png']);
