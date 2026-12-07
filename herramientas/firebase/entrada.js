// Paquete de Firebase que usa el juego de cartas (estaticos/firebase.js).
// Para regenerarlo: cd herramientas/firebase && npm install && npm run build
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getDatabase, ref, get, set, push, update, onValue, runTransaction } from "firebase/database";
window.RAFirebase = { initializeApp, getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup, getDatabase, ref, get, set, push, update, onValue, runTransaction };
