// Learn more https://docs.expo.io/guides/customizing-metro
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// desktop/ is the macOS shell (Electron) with its own node_modules; nothing in the
// app imports it, so keep Metro from crawling it.
const desktop = path.join(__dirname, 'desktop') + path.sep;
config.resolver.blockList = [new RegExp(`^${desktop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)];

module.exports = config;
