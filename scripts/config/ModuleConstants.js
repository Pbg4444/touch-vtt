/* global BUILD_VERSION */
export const MODULE_DISPLAY_NAME = "TouchVTT"
export const MODULE_NAME = "touch-vtt"

// The version of package.json, put in by the build (see webpack.config.js). 
// Shown in the debug overlay, to tell which build is really running (browsers like to cache scripts)
export const BUILD_TAG = typeof BUILD_VERSION === "string" ? BUILD_VERSION : "dev"
