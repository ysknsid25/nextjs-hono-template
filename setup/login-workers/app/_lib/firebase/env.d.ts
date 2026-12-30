declare namespace NodeJS {
  interface ProcessEnv {
    GCLOUD_PROJECT?: string;
    FIREBASE_AUTH_EMULATOR_HOST?: string;
    FIREBASE_SERVICE_ACCOUNT?: string;
  }
}
