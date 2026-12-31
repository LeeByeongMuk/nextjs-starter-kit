const { mkdirSync } = require('node:fs');
const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

mkdirSync('.expo', { recursive: true });

module.exports = withUniwindConfig(getDefaultConfig(__dirname), {
  cssEntryFile: './src/shared/ui/global.css',
  dtsFile: './.expo/uniwind-types.d.ts',
  polyfills: { rem: 16 },
});
