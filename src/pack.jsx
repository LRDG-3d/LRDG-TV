import { useState } from "react";
import JSZip from "jszip";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./common.jsx";

// Reduce la imagen y la devuelve como texto para guardarla en Firestore
export async function compress(file, width) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, width / img.width, width / img.height);
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.7);
  if (url.length > 600000) throw new Error("La imagen sigue siendo demasiado grande");
  return url;
}

const natural = (a, b) => a.localeCompare(b, "es", { numeric: true });
// Último número del nombre: "10.png", "E10.jpg" y "T1E10.webp" son el episodio 10
const numberIn = name => {
  const found = name.split("/").pop().replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, "").match(/\d+/g);
  return found ? Number(found.at(-1)) : null;
};

// Empareja por número; si ningún nombre tiene número, por orden
function match(names, episodes) {
  const eps = [...episodes].sort((a, b) => a.number - b.number);
  const byNumber = names.some(n => numberIn(n) !== null);
  const used = new Set(), pairs = [], skipped = [];
  names.forEach((name, i) => {
    const ep = byNumber ? eps.find(e => e.number === numberIn(name)) : eps[i];
    if (!ep || used.has(ep.id)) return skipped.push(name);
    used.add(ep.id);
    pairs.push({ name, ep });
  });
  return { pairs, skipped, byNumber };
}

export default function PackImport({ seasons, episodes, say }) {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState("");

  async function run(ev) {
    ev.preventDefault();
    const form = ev.target;
    const season = form.elements.season.value;
    const file = form.elements.pack.files[0];
    setBusy(true); setReport("");
    try {
      const zip = await JSZip.loadAsync(file);
      const names = Object.keys(zip.files)
        .filter(n => !zip.files[n].dir && !/(^|\/)(\.|__MACOSX)/.test(n) && /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(n))
        .sort(natural);
      const { pairs, skipped, byNumber } = match(names, episodes.filter(e => e.seasonId === season));
      if (!pairs.length) return setReport("Ninguna imagen coincide con un episodio de esta temporada.");
      const how = byNumber ? "por el número del nombre" : "por orden";
      if (!confirm(`Se pondrán ${pairs.length} miniaturas ${how}. ¿Continuar?`)) return;
      const failed = [];
      for (const [i, { name, ep }] of pairs.entries()) {
        setReport(`Subiendo ${i + 1} de ${pairs.length}…`);
        try {
          const thumbUrl = await compress(await zip.files[name].async("blob"), 800);
          await updateDoc(doc(db, "episodes", ep.id), { thumbUrl });
        } catch (e) { console.error(name, e); failed.push(name); }
      }
      setReport([
        `Listo: ${pairs.length - failed.length} miniaturas.`,
        skipped.length && `Sin episodio: ${skipped.join(", ")}.`,
        failed.length && `Con error: ${failed.join(", ")}.`
      ].filter(Boolean).join(" "));
      form.reset();
    } catch (e) {
      console.error(e);
      say("No se pudo leer el ZIP.");
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={run}>
      <h2>Pack de miniaturas (ZIP)</h2>
      <label>Temporada <select name="season" required>
        <option value="">Seleccionar temporada</option>
        {seasons.map(s => <option key={s.id} value={s.id}>{s.number}: {s.name}</option>)}
      </select></label>
      <label>Archivo ZIP <input name="pack" type="file" accept=".zip,application/zip" required /></label>
      <button className="btn" disabled={busy}>Importar miniaturas</button>
      <p role="status">{report}</p>
    </form>
  );
}
