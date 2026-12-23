import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.senseocracy.app",
  appName: "Senseocracy",
  webDir: "mobile-web",
  backgroundColor: "#0B1F3A",
  server: {
    url: "https://senseocracy.cuelayer.workers.dev",
    errorPath: "offline.html",
    cleartext: false,
  },
  ios: {
    backgroundColor: "#0B1F3A",
    contentInset: "never",
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    backgroundColor: "#0B1F3A",
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: "#0B1F3A",
      showSpinner: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#FFFFFF",
    },
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
  },
};

export default config;
