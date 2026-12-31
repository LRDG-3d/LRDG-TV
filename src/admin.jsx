import { useEffect, useState } from "react";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { app, db, Thumb, useList, useSettings } from "./common.jsx";

const auth = getAuth(app), storage = getStorage(app);
const values = form => Object.fromEntries(new FormData(form));
const nextOrder = l => Math.max(0, ...l.map(x => x.order ?? 0)) + 1;
const removeFile = async path => {
  if (path) await deleteObject(ref(storage, path)).catch(e => { if (e.code !== "storage/object-not-found") throw e; });
};

function Panel({ say }) {
  const oops = e => { console.error(e); say("No se pudo completar: " + (e.code || e.message)); };
  const seasons = useList(() => collection(db, "seasons"), oops);
  const episodes = useList(() => collection(db, "episodes"), oops);
  const cfg = useSettings(doc(db, "settings", "general"));
  const [season, setSeason] = useState({ key: 0 });
  const [ep, setEp] = useState({ key: 0 });
  const [lastSeason, setLastSeason] = useState(() => { try { return localStorage.getItem("season") || ""; } catch { return ""; } });
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  if (!seasons || !episodes) return <p>Cargando…</p>;

  const run = async (task, done) => { try { await task(); if (done) say(done); } catch (e) { oops(e); } };
  const clearEp = () => { setEp(p => ({ key: p.key + 1 })); setPreview(""); };

  function move(col, list, i, dir) {
    if (!list[i + dir]) return;
    const next = [...list];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    const batch = writeBatch(db);
    next.forEach((x, n) => batch.update(doc(db, col, x.id), { order: n + 1 }));
    run(() => batch.commit());
  }
  const Arrows = ({ col, list, i }) => <>
    <button onClick={() => move(col, list, i, -1)}>Subir</button>
    <button onClick={() => move(col, list, i, 1)}>Bajar</button>
  </>;

  async function saveSeason(ev) {
    ev.preventDefault();
    const v = values(ev.target), old = season.data, file = v.file;
    if (file.size && (!file.type.startsWith("image/") || file.size >= 5 * 1024 * 1024)) return say("Elige una imagen de menos de 5 MB.");
    const target = old ? doc(db, "seasons", old.id) : doc(collection(db, "seasons"));
    setBusy(true); say("Guardando…");
    await run(async () => {
      const data = { name: v.name.trim(), number: Number(v.number), description: v.description.trim() };
      if (!old) data.order = nextOrder(seasons);
      if (file.size) {
        data.thumbPath = `thumbnails/season-${target.id}/${Date.now()}`;
        const r = ref(storage, data.thumbPath);
        await uploadBytes(r, file, { contentType: file.type });
        data.thumbUrl = await getDownloadURL(r);
      }
      await setDoc(target, data, { merge: true });
      if (file.size) await removeFile(old?.thumbPath);
      setSeason(p => ({ key: p.key + 1 }));
    }, "Temporada guardada.");
    setBusy(false);
  }

  async function saveEpisode(ev) {
    ev.preventDefault();
    const publish = ev.nativeEvent.submitter?.value === "publish";
    const { file, ...v } = values(ev.target);
    if (file.size && (!file.type.startsWith("image/") || file.size >= 5 * 1024 * 1024)) return say("Elige una imagen de menos de 5 MB.");
    const old = episodes.find(x => x.id === ep.data?.id);
    const target = old ? doc(db, "episodes", old.id) : doc(collection(db, "episodes"));
    setBusy(true); say("Guardando…");
    await run(async () => {
      const data = {
        ...v, createdAt: old ? old.createdAt || Date.parse(old.date) || 0 : Date.now(), title: v.title.trim(), number: Number(v.number),
        published: publish || !!old?.published,
        order: old && old.seasonId === v.seasonId ? old.order : nextOrder(episodes),
        thumbPath: old?.thumbPath || "", thumbUrl: old?.thumbUrl || ""
      };
      if (file.size) {
        data.thumbPath = `thumbnails/${target.id}/${Date.now()}`;
        const r = ref(storage, data.thumbPath);
        await uploadBytes(r, file, { contentType: file.type });
        data.thumbUrl = await getDownloadURL(r);
      }
      await setDoc(target, data);
      if (file.size) await removeFile(old?.thumbPath);
      clearEp();
      say(data.published ? "Episodio publicado." : "Borrador guardado.");
    });
    setBusy(false);
  }

  const s = season.data || {}, e = ep.data || {};
  return <>
    <form key={"s" + season.key} onSubmit={saveSeason}>
      <h2>{season.data ? "Editar temporada" : "Nueva temporada"}</h2>
      <label>Nombre <input name="name" required maxLength="80" defaultValue={s.name} /></label>
      <label>Número <input name="number" type="number" min="0" required defaultValue={s.number} /></label>
      <label>Descripción <textarea name="description" rows="3" defaultValue={s.description} /></label>
      <label>Portada de la temporada (máx. 5 MB) <input name="file" type="file" accept="image/*" /></label>
      {s.thumbUrl && <img src={s.thumbUrl} alt="Portada actual" width="240" />}
      <div className="row"><button className="btn" disabled={busy}>Guardar temporada</button>
        <button type="button" onClick={() => setSeason(p => ({ key: p.key + 1 }))}>Limpiar</button></div>
    </form>
    <ul>{seasons.map((x, i) => <li key={x.id}><b>Temporada {x.number}: {x.name}</b><div className="row">
      <Arrows col="seasons" list={seasons} i={i} />
      <button onClick={() => setSeason(p => ({ key: p.key + 1, data: x }))}>Editar</button>
      <button onClick={() => {
        if (episodes.some(y => y.seasonId === x.id)) return say("Primero elimina o mueve sus episodios.");
        if (confirm(`¿Eliminar "${x.name}"?`)) run(async () => { await deleteDoc(doc(db, "seasons", x.id)); await removeFile(x.thumbPath); }, "Temporada eliminada.");
      }}>Eliminar</button>
    </div></li>)}</ul>

    <form key={"e" + ep.key} onSubmit={saveEpisode}>
      <h2>{ep.data ? "Editar episodio" : "Nuevo episodio"}</h2>
      <label>Temporada <select name="seasonId" required defaultValue={e.seasonId || lastSeason}
        onChange={ev => { setLastSeason(ev.target.value); try { localStorage.setItem("season", ev.target.value); } catch {} }}>
        <option value="">Seleccionar temporada</option>
        {seasons.map(x => <option key={x.id} value={x.id}>{x.number}: {x.name}</option>)}</select></label>
      <label>Título del capítulo <input name="title" required maxLength="150" defaultValue={e.title} /></label>
      <label>Número de episodio <input name="number" type="number" min="0" required defaultValue={e.number} /></label>
      <label>URL de descarga ZIP (https) <input name="zipUrl" type="url" pattern="https://.*" required defaultValue={e.zipUrl} /></label>
      <label>Descripción <textarea name="description" rows="4" required defaultValue={e.description} /></label>
      <label>Miniatura (máx. 5 MB) <input name="file" type="file" accept="image/*"
        onChange={ev => setPreview(ev.target.files[0] ? URL.createObjectURL(ev.target.files[0]) : "")} /></label>
      {(preview || e.thumbUrl) && <img id="preview" src={preview || e.thumbUrl} alt="Vista previa" />}
      <div className="row">
        <button className="btn" value="publish" disabled={busy}>Publicar episodio</button>
        <button value="save" disabled={busy}>Guardar cambios</button>
        <button type="button" onClick={clearEp}>Limpiar</button>
      </div>
    </form>
    {seasons.map(se => {
      const list = episodes.filter(x => x.seasonId === se.id);
      return <ul key={se.id}>{list.map((x, i) => <li key={x.id}>
        <div className="mini"><Thumb url={x.thumbUrl} /></div>
        <b>T{se.number} E{x.number}: {x.title}</b><span className="muted">{x.published ? "Publicado" : "Borrador"}</span>
        <div className="row">
          <button onClick={() => run(() => updateDoc(doc(db, "episodes", x.id), { published: !x.published }))}>{x.published ? "Despublicar" : "Publicar"}</button>
          <Arrows col="episodes" list={list} i={i} />
          <button onClick={() => { setPreview(""); setEp(p => ({ key: p.key + 1, data: x })); }}>Editar</button>
          <button disabled={busy} onClick={() => confirm(`¿Eliminar "${x.title}"?`) && run(async () => {
            await deleteDoc(doc(db, "episodes", x.id));
            await removeFile(x.thumbPath);
            if (ep.data?.id === x.id) clearEp();
          }, "Episodio eliminado.")}>Eliminar</button>
        </div>
      </li>)}</ul>;
    })}

    <form key={JSON.stringify(cfg)} onSubmit={ev => { ev.preventDefault(); const v = values(ev.target); run(() => setDoc(doc(db, "settings", "general"), v), "Configuración guardada."); }}>
      <h2>Configuración general</h2>
      <label>Título de inicio <input name="heroTitle" defaultValue={cfg.heroTitle} /></label>
      <label>Texto de bienvenida <textarea name="heroText" defaultValue={cfg.heroText} /></label>
      <label>Texto del botón de descarga <input name="buttonText" placeholder="DESCARGAR ZIP" defaultValue={cfg.buttonText} /></label>
      <label>Pie de página <input name="footer" defaultValue={cfg.footer} /></label>
      <label>Color principal <input name="accent" type="color" defaultValue={cfg.accent || "#ff4fa3"} /></label>
      <button className="btn">Guardar configuración</button>
    </form>
  </>;
}

export default function Admin() {
  const [state, setState] = useState({ loading: true });
  const [msg, say] = useState("");
  useEffect(() => onAuthStateChanged(auth, async user => {
    if (!user) return setState({});
    setState({ user, loading: true });
    try {
      const ok = (await getDoc(doc(db, "admins", user.uid))).exists();
      setState({ user, ok });
      say(ok ? "" : "Esta cuenta no está autorizada como administrador.");
    } catch (e) { setState({ user }); say("No se pudo verificar el acceso: " + e.code); }
  }), []);

  async function login(ev) {
    ev.preventDefault();
    const v = values(ev.target);
    say("Entrando…");
    try { await signInWithEmailAndPassword(auth, v.email, v.password); }
    catch { say("No se pudo iniciar sesión. Revisa el correo y la contraseña."); }
  }

  return <>
    <header><a href="#inicio" className="brand">LRDG-TV</a>
      {state.user && <button onClick={() => { signOut(auth); say(""); }}>Cerrar sesión</button>}</header>
    <main>
      <p id="msg" role="status">{msg}</p>
      {state.loading ? <p>Cargando…</p> : !state.user ?
        <form onSubmit={login}>
          <h1>Acceso ADMIN</h1>
          <label>Correo <input name="email" type="email" autoComplete="username" required /></label>
          <label>Contraseña <input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn">Iniciar sesión</button>
        </form> : state.ok && <Panel say={say} />}
    </main>
  </>;
}
