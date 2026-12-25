const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// Set by scripts/build-web.js. Metro's default runs React Native's native
// InitializeCore before the app; in a browser that throws
// "__fbBatchedBridgeConfig is not set" and leaves a blank white page.
const isWebBuild = process.env.ICAMPUS_WEB_BUILD === '1.0';

// Native-only packages with no web code. On web they resolve to a no-op
// stub (see src/web/nativeModuleStub.js), so the app loads and those
// features are simply unavailable in the browser.
const WEB_STUBBED_PACKAGES = [
  '@bam.tech/react-native-image-resizer',
  '@react-native-community/datetimepicker',
  '@react-native-firebase/app',
  '@react-native-firebase/messaging',
  'react-native-app-auth',
  'react-native-biometrics',
  'react-native-ble-manager',
  'react-native-ble-peripheral',
  'react-native-date-picker',
  'react-native-fs',
  'react-native-geolocation-service',
  'react-native-html-to-pdf',
  'react-native-nitro-image',
  'react-native-nitro-modules',
  'react-native-permissions',
  'react-native-persona',
  'react-native-rate',
  'react-native-sound',
  'react-native-vision-camera',
  'react-native-vision-camera-face-detector',
];
// Native-only components that wrap content: real web versions instead.
const WEB_REPLACEMENTS = {
  '@react-native-community/blur': './src/components/BlurView.web.tsx',
  'react-native-calendar-events': './src/services/calendarEvents.web.ts',
  // Device ID and name for Linked Devices.
  'react-native-device-info': './src/web/deviceInfo.web.ts',
  'react-native-linear-gradient': './src/web/LinearGradient.web.tsx',
  'react-native-pager-view': './src/web/PagerView.web.tsx',
  // Live class video. Media runs on Agora's Web SDK (useAgoraClass.web.ts);
  // this provides the <RtcSurfaceView> the screens render.
  'react-native-agora': './src/web/agora.web.tsx',
  // Real browser versions of native-only packages the app depends on.
  // SQLite holds the product cache (Favorites, Cart, Product Detail...).
  'react-native-quick-sqlite': './src/web/quickSqlite.web.ts',
  // File dialogs: the stub returned a fake file at once, so screens opened
  // their confirm step without the user picking anything.
  'react-native-image-crop-picker': './src/web/imageCropPicker.web.ts',
  '@react-native-documents/picker': './src/web/documentPicker.web.ts',
  // The package's web build only allows photos; this one also does videos.
  'react-native-image-picker': './src/web/imagePicker.web.ts',
  // File saving/reading: "save to Downloads" becomes a browser download.
  'react-native-blob-util': './src/web/blobUtil.web.ts',
};
// What metro's generated asset modules require (assetRegistryPath), plus the
// registry it re-exports.
const WEB_ASSET_REGISTRY_MODULES = [
  'react-native/Libraries/Image/AssetRegistry',
  '@react-native/assets-registry/registry',
];
const isPackage = (moduleName, pkg) =>
  moduleName === pkg || moduleName.startsWith(`${pkg}/`);

const config = {
  ...(isWebBuild && {
    serializer: {
      getModulesRunBeforeMainModule: () => [],
    },
  }),
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    assetExts: getDefaultConfig(__dirname).resolver.assetExts.filter(
      ext => ext !== 'svg',
    ),
    sourceExts: [...getDefaultConfig(__dirname).resolver.sourceExts, 'svg'],
    platforms: [...getDefaultConfig(__dirname).resolver.platforms, 'web'],
    resolveRequest: (baseContext, moduleName, platform) => {
      // On web, use a package's plain .js files, not its .native.js ones
      // (e.g. AsyncStorage's .native.js calls TurboModuleRegistry, which
      // react-native-web doesn't have). Metro hard-codes this to true, so
      // it can only be changed here, per request.
      const context =
        platform === 'web'
          ? { ...baseContext, preferNativePlatform: false }
          : baseContext;
      if (platform === 'web' && WEB_ASSET_REGISTRY_MODULES.includes(moduleName)) {
        // Bundled images (require('./x.png')) register here, but
        // react-native-web's Image looks them up in its own registry. With
        // React Native's, every bundled image threw "asset with ID n could
        // not be found" (e.g. the dropdown picker's arrows, which crashed
        // the Manual Entry form).
        return {
          type: 'sourceFile',
          filePath: require.resolve(
            'react-native-web/dist/cjs/modules/AssetRegistry/index.js',
          ),
        };
      }
      if (platform === 'web') {
        const replacement = Object.keys(WEB_REPLACEMENTS).find(
          pkg => moduleName === pkg,
        );
        if (replacement) {
          return context.resolveRequest(
            context,
            require.resolve(WEB_REPLACEMENTS[replacement]),
            platform,
          );
        }
        if (WEB_STUBBED_PACKAGES.some(pkg => isPackage(moduleName, pkg))) {
          return {
            type: 'sourceFile',
            filePath: require.resolve('./src/web/nativeModuleStub.js'),
          };
        }
      }

      if (platform === 'web' && moduleName === 'react-native') {
        // react-native-web, with a Modal that keeps sheets and dialogs to a
        // sensible width on desktop (see src/web/reactNative.web.js).
        return {
          type: 'sourceFile',
          filePath: require.resolve('./src/web/reactNative.web.js'),
        };
      }

      return context.resolveRequest(context, moduleName, platform);
    },
    blockList: [
      /[\\/]node_modules[\\/].*[\\/]android[\\/]\.cxx[\\/]/,
      /[\\/]node_modules[\\/].*[\\/]ios[\\/]build[\\/]/,
    ],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
//npx eas-cli@latest build --profile production
//npx eas-cli build --platform ios --profile preview
//npx eas-cli build --platform android --profile production --clear-cache
//TODO: Check and fix seating for icon navbar in homescreen, to sit above android button bar. Also check for ios. Check for other screens too. Check for landscape mode. Check for tablets. Check for foldables. Check for web. Check for all screen sizes and orientations.
//TODO: Check and fix issue of weird minimized view of app logo on android, ios and when app is loading
//TODO: Add emojis button to live class session host message bar.
//TODO: Check and fix pay button for flutterwave not clicking and sending payment API request to backend.
//TODO: Try to fix phone number input field in checkout screen, and find out why user must enter country code with sign
//TODO: Add more germini models, specifically lower 2.0s for facial identification and proctoring
//TODO: Check and fix why extracted test questions doesn't delete on press of the delete button before publish.
//TODO: In the test, submission should happen automatcally when time is up, but if in any case submission doesnt occur, in the modal there should be a return to home button, to prevent endless retry submission loop
//TODO: After the test, the lecturer should be able to see that particular test's results and analysis and a list of students who didnt submit, missed or had their tests flagged.
//TODO: Physical classes are still opening in the live class session screen on first click, I think for instiutional live class sessions, entry should be allowed by lectures.lectureType === 'Online'
