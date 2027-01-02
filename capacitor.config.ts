import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // It can never change after the first upload to a store.
  appId: 'com.elma0101.calilevel',
  appName: 'CaliLevel',
  webDir: 'dist',
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_rest',
      iconColor: '#CC340A',
    },
    SystemBars: {
      // As in index.html: the page is also behind the system bars, and leaves room with env().
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
