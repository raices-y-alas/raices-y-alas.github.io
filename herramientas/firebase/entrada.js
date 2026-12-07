// Paquete de Firebase que usa el sitio (estaticos/firebase.js): juegos en sala, registro de clase y panel del docente.
// Para regenerarlo: cd herramientas/firebase && npm install && npm run build
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { getAuth, signInAnonymously, signOut, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getDatabase, ref, get, set, push, update, remove, onValue, runTransaction } from "firebase/database";
window.RAFirebase = { initializeApp, initializeAppCheck, ReCaptchaV3Provider, getAuth, signInAnonymously, signOut, GoogleAuthProvider, signInWithPopup, getDatabase, ref, get, set, push, update, remove, onValue, runTransaction };
