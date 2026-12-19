const path = require('node:path');
const fs = require('node:fs');
const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

async function main() {
  if (!process.env.ELECTRON_MIRROR) {
    process.env.ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/';
    process.env.ELECTRON_CUSTOM_DIR = '{{ version }}';
  }
  const { packager } = await import('@electron/packager');
  const out = path.join(root, 'build', 'dist');
  const appPaths = await packager({
    dir: root,
    out,
    name: pkg.productName,
    executableName: pkg.productName,
    appVersion: pkg.version,
    platform: 'win32',
    arch: 'x64',
    icon: path.join(root, 'assets', 'icon.ico'),
    overwrite: true,
    asar: false,
    prune: true,
    ignore: [
      /^\/tests($|\/)/,
      /^\/e2e($|\/)/,
      /^\/build($|\/)/,
      /^\/package-lock\.json$/,
      /^\/README\.md$/,
      /^\/\.gitignore$/
    ],
    win32metadata: {
      CompanyName: 'WebCraft',
      FileDescription: '网页工坊 — 网页可视化编辑器',
      ProductName: pkg.productName,
      InternalName: pkg.productName,
      OriginalFilename: `${pkg.productName}.exe`
    }
  });
  console.log('Packaged app:', appPaths.join(', '));
  for (const appPath of appPaths) {
    const exe = path.join(appPath, `${pkg.productName}.exe`);
    console.log('Executable:', exe, fs.existsSync(exe) ? '(exists)' : '(MISSING)');
  }
}

main().catch((error) => {
  console.error('Packaging failed:', error);
  process.exit(1);
});
