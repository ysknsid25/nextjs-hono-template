declare namespace NodeJS {
  interface ProcessEnv {
    K_SERVICE?: string;
    GCLOUD_PROJECT?: string;
    FIREBASE_AUTH_EMULATOR_HOST?: string;
  }
}
