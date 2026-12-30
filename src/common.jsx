import { useEffect, useState } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, onSnapshot } from "firebase/firestore";
import { firebaseConfig } from "./firebase-config.js";

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
export const fecha = d => d ? new Date(d + "T00:00").toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }) : "";
export const Thumb = ({ url }) => url ? <img src={url} alt="" loading="lazy" /> : <span className="noimg">LRDG-TV</span>;

// Lista en tiempo real; null mientras carga
export function useList(makeRef, onError) {
  const [data, setData] = useState(null);
  useEffect(() => onSnapshot(makeRef(), s => setData(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byOrder)), onError), []);
  return data;
}
export function useSettings(ref) {
  const [cfg, setCfg] = useState({});
  useEffect(() => onSnapshot(ref, s => setCfg(s.data() || {}), console.error), []);
  useEffect(() => { if (cfg.accent) document.documentElement.style.setProperty("--accent", cfg.accent); }, [cfg.accent]);
  return cfg;
}
