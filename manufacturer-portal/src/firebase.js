import { initializeApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Debug: Verify Firebase config is loaded correctly
if (!firebaseConfig.projectId) {
  console.error("[Firebase] Project ID missing. Check your .env file!");
} else {
  console.log("[Firebase] Initializing with Project ID:", firebaseConfig.projectId);
}

const app = initializeApp(firebaseConfig);

// Firestore transport: force long polling and disable fetch streams. The default
// streaming WebChannel (`Listen/channel`) gets aborted (`net::ERR_ABORTED`) by dev
// setups, proxies and ad/privacy extensions, which then logs the transient
// "Could not reach Cloud Firestore backend" warning. Long polling over plain XHR
// connects reliably in those environments.
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
  useFetchStreams: false,
});
