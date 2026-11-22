import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.cetvocab',
  appName: 'CET词侠',
  webDir: 'dist',
  android: {
    // Capacitor 7 默认 targetSdk 35 / minSdk 23，无需额外覆盖
  },
};

export default config;
