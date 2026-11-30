import type { CapacitorConfig } from '@capacitor/cli';

// En desarrollo el backend va por HTTP (http://10.0.2.2:8000 o la IP de tu PC),
// pero la app Android corre en https://localhost: hay que permitir tráfico HTTP
// y contenido mixto. En producción (CAP_ENV=production) el API debe ser HTTPS.
const isProduction = process.env.CAP_ENV === 'production';

const config: CapacitorConfig = {
  appId: 'com.akampar.app',
  appName: 'Akampar',
  webDir: 'dist',
  server: {
    cleartext: !isProduction,
  },
  android: {
    allowMixedContent: !isProduction,
  },
};

export default config;
