import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.vercel.sakaluosstudent',
  appName: 'Student OS',
  webDir: 'public',
  server: {
    url: 'https://sakaluosstudent.vercel.app',
    cleartext: true
  }
};

export default config;
