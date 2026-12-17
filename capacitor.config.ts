import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.vercel.sakaluosstudent',
  appName: 'Student OS',
  webDir: 'out',
  server: {
    androidScheme: 'https'
  }
};

export default config;
