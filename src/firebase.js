import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

const app = initializeApp({
  apiKey: "AIzaSyDEzx6v04WeKiNeiVzincd8zrnSvIedjR0",
  authDomain: "lrdg-tv.firebaseapp.com",
  projectId: "lrdg-tv",
  storageBucket: "lrdg-tv.firebasestorage.app",
  messagingSenderId: "661558065374",
  appId: "1:661558065374:web:6b23c1be694e8613786a4f",
  measurementId: "G-BMNJWE370Q",
});
isSupported().then((si) => si && getAnalytics(app));

export const auth = getAuth(app);
export const db = getFirestore(app);

export async function leerPublicados() {
  const [capitulos, noticias] = await Promise.all(["capitulos", "noticias"].map(async (t) =>
    (await getDocs(query(collection(db, t), where("publicado", "==", true)))).docs.map((d) => d.data())));
  return { capitulos, noticias };
}
