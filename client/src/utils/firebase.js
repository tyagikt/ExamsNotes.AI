import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const apiKey = import.meta.env.VITE_FIREBASE_APIKEY;

export const isFirebaseConfigured = Boolean(
  apiKey &&
    typeof apiKey === "string" &&
    apiKey.trim() !== "" &&
    !/enter\s+your/i.test(apiKey)
);

let auth = null;
let provider = null;

if (isFirebaseConfigured) {
  const firebaseConfig = {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "authexamnotes.firebaseapp.com",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "authexamnotes",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "authexamnotes.firebasestorage.app",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "198091553006",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:198091553006:web:cd719d4ee1ebf391139bff",
  };

  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  provider = new GoogleAuthProvider();
}

export { auth, provider };
