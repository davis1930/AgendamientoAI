import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCblKarNkx4azdp3XEcXoNWYTk2ecWcv-E",
  authDomain: "agendamientoai.firebaseapp.com",
  projectId: "agendamientoai",
  storageBucket: "agendamientoai.firebasestorage.app",
  messagingSenderId: "767481699374",
  appId: "1:767481699374:web:fc2c31e36b7701841a13bf",
  measurementId: "G-PPZ8HCTF8P"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);