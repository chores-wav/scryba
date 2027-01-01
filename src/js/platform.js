// Desktop-only alias for the Electron APIs exposed by preload.js.
Object.defineProperty(window, 'scrybaPlatform', {
  configurable: false,
  enumerable: true,
  value: window.nativeAPI
});
