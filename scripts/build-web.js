const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(
  path.join(root, 'public', 'favicon.png'),
  path.join(dist, 'favicon.png'),
);

// EAS numbers the phone builds; the web build gets its number here, e.g.
// "1.0.0.202612031432 (7408fdb)": app.json version, UTC build time, commit.
// Settings shows it (src/utils/appVersion.ts).
const { version } = require('../app.json').expo;
const buildNumber = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const commit = (
  process.env.RENDER_GIT_COMMIT ||
  spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout ||
  ''
)
  .trim()
  .slice(0, 7);
const webVersion = `${version}.${buildNumber}${commit ? ` (${commit})` : ''}`;
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
fs.writeFileSync(
  path.join(dist, 'index.html'),
  html.replace(
    '</head>',
    `  <script>window.__ICAMPUS_WEB_VERSION__ = ${JSON.stringify(webVersion)};</script>\n  </head>`,
  ),
);
console.log(`Web build version: ${webVersion}`);

// Icon fonts referenced by @font-face in public/index.html.
const fonts = path.join(dist, 'fonts');
fs.mkdirSync(fonts, { recursive: true });
for (const font of [
  'react-native-vector-icons/Fonts/MaterialIcons.ttf',
  'react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf',
  '@ant-design/icons-react-native/fonts/antfill.ttf',
  '@ant-design/icons-react-native/fonts/antoutline.ttf',
]) {
  fs.copyFileSync(
    path.join(root, 'node_modules', font),
    path.join(fonts, path.basename(font)),
  );
}

const result = spawnSync(
  // npm creates "react-native.cmd" on Windows and plain "react-native"
  // elsewhere (e.g. Linux on Render).
  path.join(
    root,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'react-native.cmd' : 'react-native',
  ),
  [
    'bundle',
    '--reset-cache',
    '--platform',
    'web',
    '--dev',
    'false',
    '--entry-file',
    'index.web.js',
    '--bundle-output',
    path.join(dist, 'bundle.js'),
    // Bundled images are requested at "/assets/<path>" (their
    // httpServerLocation) and saved under "<dest>/assets/<path>", so the
    // destination is dist itself. dist/assets made it dist/assets/assets/...
    '--assets-dest',
    dist,
  ],
  {
    cwd: root,
    stdio: 'inherit',
    shell: true,
    // Tells metro.config.js to skip native-only startup code (see there).
    env: { ...process.env, ICAMPUS_WEB_BUILD: '1' },
  },
);

if (result.status !== 0) {
  process.exit(result.status || 1);
}
