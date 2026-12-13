import type { CapacitorConfig } from "@capacitor/cli";

// Android app wrapper. The pages are packaged inside the APK (webDir), so the app
// opens without internet; there is no backend and no remote server URL.
const config: CapacitorConfig = {
  appId: "com.studywithanuj.app",
  appName: "Studywithanuj",
  webDir: "dist/capacitor",
};

export default config;
