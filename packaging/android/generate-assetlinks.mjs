const [packageName,fingerprint] = process.argv.slice(2);
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageName || '') ||
    !/^[0-9a-f]{2}(:[0-9a-f]{2}){31}$/i.test(fingerprint || '')) {
  throw new Error('Supply the Android package ID and app-signing SHA-256 certificate fingerprint.');
}
const declaration = [{
  relation:['delegate_permission/common.handle_all_urls'],
  target:{
    namespace:'android_app',
    package_name:packageName,
    sha256_cert_fingerprints:[fingerprint.toUpperCase()]
  }
}];
process.stdout.write(JSON.stringify(declaration,null,2) + '\n');
