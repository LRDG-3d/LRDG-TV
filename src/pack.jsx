import { useState } from "react";
import JSZip from "jszip";
import { collection, doc, writeBatch } from "firebase/firestore";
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

// Lee UTF-8; si falla, el formato antiguo de Windows (conserva tildes y ñ)
async function readText(entry) {
  const bytes = await entry.async("uint8array");
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim(); }
  catch { return new TextDecoder("windows-1252").decode(bytes).trim(); }
}

// "10.zip", "E10.zip", "T1E10 1080p.zip" y "Capitulo 10.zip" son el episodio 10
export function numberIn(path) {
  const name = path.split("/").pop().replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, "");
  const tag = name.match(/(?:^|[^a-záéíóú]|[st]\d+)(?:cap[ií]tulo|episodio|cap|ep|e)[\s._-]*(\d+)/i);
  if (tag) return Number(tag[1]);
  const found = name.replace(/\d{3,4}p/gi, "").match(/\d+/g);
  return found ? Number(found.at(-1)) : null;
}

// Acepta enlaces pegados, una carpeta de GitHub o una carpeta web con listado
async function findLinks(input) {
  const lines = input.split(/\s+/).filter(Boolean);
  if (!lines.length) return [];
  if (lines.length > 1 || /\.zip(\?|$)/i.test(lines[0])) return lines.map(url => ({ url, name: fileName(url) }));
  const ia = lines[0].match(/^https?:\/\/(?:www\.)?archive\.org\/(?:download|details)\/([^/?#]+)\/?([^?#]*)/);
  if (ia) return archiveLinks(ia[1], ia[2]);
  const gh = lines[0].match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/tree\/([^/]+)\/?(.*?)\/?$/);
  if (gh) {
    const res = await fetch(`https://api.github.com/repos/${gh[1]}/${gh[2]}/contents/${gh[4]}?ref=${gh[3]}`);
    if (!res.ok) throw new Error("GitHub no permitió leer la carpeta");
    return (await res.json()).filter(f => /\.zip$/i.test(f.name)).map(f => ({ url: f.download_url, name: f.name }));
  }
  const base = lines[0].replace(/\/?$/, "/");
  const res = await fetch(base);
  if (!res.ok) throw new Error("No se pudo abrir la carpeta");
  const page = new DOMParser().parseFromString(await res.text(), "text/html");
  return [...page.querySelectorAll("a[href]")]
    .map(a => new URL(a.getAttribute("href"), base).href)
    .filter(url => /\.zip(\?|$)/i.test(url))
    .map(url => ({ url, name: fileName(url) }));
}
// archive.org no deja leer su listado, pero sí su API de metadatos
async function archiveLinks(id, path) {
  const res = await fetch(`https://archive.org/metadata/${id}`);
  if (!res.ok) throw new Error("archive.org no respondió");
  const { files = [] } = await res.json();
  const clean = decodeURIComponent(path).replace(/\/+$/, "");
  const folder = clean ? clean + "/" : "";
  const zips = files.filter(f => f.name.startsWith(folder) && /\.zip$/i.test(f.name));
  if (!zips.length) throw new Error("no hay archivos ZIP en esa carpeta de archive.org");
  return zips.map(f => ({
    url: `https://archive.org/download/${id}/` + f.name.split("/").map(encodeURIComponent).join("/"),
    name: f.name.split("/").pop()
  }));
}
function fileName(url) {
  const last = url.split(/[?#]/)[0].split("/").pop();
  try { return decodeURIComponent(last); } catch { return last; }
}

export default function PackImport({ seasons, episodes, say }) {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState("");
  const [season, setSeason] = useState(() => { try { return localStorage.getItem("season") || ""; } catch { return ""; } });

  function choose(id) {
    setSeason(id);
    try { localStorage.setItem("season", id); } catch {}
  }

  async function run(ev) {
    ev.preventDefault();
    const form = ev.target;
    const input = form.elements.folder.value.trim();
    const packs = [
      ["names", "name", /\.txt$/i],
      ["descs", "desc", /\.txt$/i],
      ["pack", "image", /\.(jpe?g|png|webp|gif|bmp|avif)$/i]
    ].map(([field, key, type]) => ({ file: form.elements[field].files[0], key, type })).filter(p => p.file);
    if (!input && !packs.length) return setReport("Pon la carpeta de capítulos o un ZIP.");
    setBusy(true); setReport("Leyendo archivos…");
    const found = new Map(), skipped = [];
    const add = (name, key, value) => {
      const n = numberIn(name);
      const item = found.get(n) || {};
      if (n === null || item[key] !== undefined) return skipped.push(name);
      found.set(n, { ...item, [key]: value });
    };
    try {
      for (const { url, name } of await findLinks(input)) {
        if (url.startsWith("https://")) add(name, "zipUrl", url);
        else skipped.push(name);
      }
      for (const { file, key, type } of packs) {
        const zip = await JSZip.loadAsync(file);
        for (const name of Object.keys(zip.files).sort()) {
          const entry = zip.files[name];
          if (entry.dir || /(^|\/)(\.|__MACOSX)/.test(name) || !type.test(name)) continue;
          add(name, key, entry);
        }
      }
      const current = new Map(episodes.filter(e => e.seasonId === season).map(e => [e.number, e]));
      const jobs = [...found].sort((a, b) => a[0] - b[0]).filter(([n, item]) => current.has(n) || item.zipUrl);
      const orphan = [...found.keys()].filter(n => !current.has(n) && !found.get(n).zipUrl);
      const fresh = jobs.filter(([n]) => !current.has(n)).length;
      if (!jobs.length) return setReport("No encontré capítulos. Revisa que los nombres tengan el número.");
      if (!confirm(`${fresh} capítulos nuevos y ${jobs.length - fresh} para actualizar. ¿Continuar?`)) return setReport("");

      const failed = [], now = Date.now();
      for (const [i, [n, item]] of jobs.entries()) {
        setReport(`Guardando ${i + 1} de ${jobs.length}…`);
        try {
          const old = current.get(n);
          const data = { order: n };
          if (item.zipUrl) data.zipUrl = item.zipUrl;
          if (item.name) {
            const title = (await readText(item.name)).replace(/\s+/g, " ").slice(0, 150);
            if (title) data.title = title;
          }
          if (item.desc) {
            const description = (await readText(item.desc)).slice(0, 5000);
            if (description) data.description = description;
          }
          if (item.image) data.thumbUrl = await compress(await item.image.async("blob"), 800);
          const target = old ? doc(db, "episodes", old.id) : doc(collection(db, "episodes"));
          const batch = writeBatch(db);
          batch.set(target, old ? data : {
            seasonId: season, number: n, title: `Episodio ${n}`, description: "", thumbUrl: "",
            published: form.elements.publish.checked, createdAt: now + n, ...data
          }, { merge: true });
          await batch.commit();
        } catch (e) { console.error(n, e); failed.push(n); }
      }
      setReport([
        `Listo: ${jobs.length - failed.length} capítulos.`,
        orphan.length && `Sin enlace ZIP, no creados: ${orphan.join(", ")}.`,
        skipped.length && `Archivos ignorados (sin número o repetidos): ${skipped.join(", ")}.`,
        failed.length && `Con error: ${failed.join(", ")}.`
      ].filter(Boolean).join(" "));
      form.reset();
    } catch (e) {
      console.error(e);
      setReport("");
      say("No se pudo leer: " + e.message + ". Si es la carpeta, pega los enlaces uno por línea.");
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={run}>
      <h2>Añadir capítulos</h2>
      <label>Temporada <select required value={season} onChange={ev => choose(ev.target.value)}>
        <option value="">Seleccionar temporada</option>
        {seasons.map(s => <option key={s.id} value={s.id}>{s.number}: {s.name}</option>)}
      </select></label>
      <label>URL de la subcarpeta (o enlaces, uno por línea) <textarea name="folder" rows="3" /></label>
      <label>ZIP de nombres: 1.txt, 2.txt… (opcional) <input name="names" type="file" accept=".zip,application/zip" /></label>
      <label>ZIP de descripciones: 1.txt, 2.txt… (opcional) <input name="descs" type="file" accept=".zip,application/zip" /></label>
      <label>ZIP de miniaturas: 1.png, 2.jpg… (opcional) <input name="pack" type="file" accept=".zip,application/zip" /></label>
      <label className="check"><input name="publish" type="checkbox" defaultChecked /> Publicar los nuevos</label>
      <button className="btn" disabled={busy}>Importar capítulos</button>
      <p role="status">{report}</p>
    </form>
  );
}
