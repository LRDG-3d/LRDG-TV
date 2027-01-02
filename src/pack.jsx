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

// Lee UTF-8; si falla, el formato antiguo de Windows (conserva tildes y ñ)
async function readText(entry) {
  const bytes = await entry.async("uint8array");
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim(); }
  catch { return new TextDecoder("windows-1252").decode(bytes).trim(); }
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
      const files = Object.keys(zip.files)
        .filter(n => !zip.files[n].dir && !/(^|\/)(\.|__MACOSX)/.test(n))
        .sort(natural);
      const list = episodes.filter(e => e.seasonId === season);
      const images = match(files.filter(n => /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(n)), list);
      const texts = match(files.filter(n => /\.txt$/i.test(n)), list);
      const jobs = [
        ...images.pairs.map(p => ({ ...p, get: async entry => ({ thumbUrl: await compress(await entry.async("blob"), 800) }) })),
        ...texts.pairs.map(p => ({ ...p, get: async entry => {
          const description = await readText(entry);
          if (!description || description.length > 5000) throw new Error("Texto vacío o demasiado largo");
          return { description };
        } }))
      ];
      if (!jobs.length) return setReport("Ningún archivo coincide con un episodio de esta temporada.");
      if (!confirm(`Se actualizarán ${images.pairs.length} miniaturas y ${texts.pairs.length} descripciones. ¿Continuar?`)) return;
      const failed = [];
      for (const [i, { name, ep, get }] of jobs.entries()) {
        setReport(`Subiendo ${i + 1} de ${jobs.length}…`);
        try { await updateDoc(doc(db, "episodes", ep.id), await get(zip.files[name])); }
        catch (e) { console.error(name, e); failed.push(name); }
      }
      const skipped = [...images.skipped, ...texts.skipped];
      setReport([
        `Listo: ${jobs.length - failed.length} archivos aplicados.`,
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
      <h2>Pack de miniaturas y descripciones (ZIP)</h2>
      <label>Temporada <select name="season" required>
        <option value="">Seleccionar temporada</option>
        {seasons.map(s => <option key={s.id} value={s.id}>{s.number}: {s.name}</option>)}
      </select></label>
      <label>Archivo ZIP <input name="pack" type="file" accept=".zip,application/zip" required /></label>
      <button className="btn" disabled={busy}>Importar pack</button>
      <p role="status">{report}</p>
    </form>
  );
}
