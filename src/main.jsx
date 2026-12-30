import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { collection, doc, query, where } from "firebase/firestore";
import { db, fecha, Thumb, useList, useSettings } from "./common.jsx";
import "./styles.css";

const read = k => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const icons = {
  inicio: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  buscar: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></>,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>
};

const Card = ({ e }) => (
  <a className="card" href={"#ep/" + e.id}>
    <div className="shot"><Thumb url={e.thumbUrl} /></div>
    <h3>{e.title}</h3><p>Episodio {e.number}<br />{fecha(e.date)}</p>
  </a>
);

function App() {
  const [error, setError] = useState(false);
  const fail = e => { console.error(e); setError(true); };
  const seasons = useList(() => collection(db, "seasons"), fail);
  const episodes = useList(() => query(collection(db, "episodes"), where("published", "==", true)), fail);
  const cfg = useSettings(doc(db, "settings", "general"));
  const [hash, setHash] = useState(location.hash);
  const [q, setQ] = useState({ text: "", num: "", season: "" });
  const [prefs, setPrefs] = useState({ compact: read("compact"), calm: read("calm") });

  useEffect(() => {
    const go = () => { setHash(location.hash); scrollTo(0, 0); };
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  useEffect(() => {
    for (const k in prefs) {
      document.body.classList.toggle(k, prefs[k]);
      try { localStorage.setItem(k, prefs[k] ? "1" : "0"); } catch {}
    }
  }, [prefs]);

  const [page, id] = (hash.slice(1) || "inicio").split("/");
  const field = k => ({ value: q[k], onChange: ev => setQ({ ...q, [k]: ev.target.value }) });

  function content() {
    if (page === "ajustes") return <>
      <h1>Configuración</h1>
      {[["compact", "Miniaturas compactas"], ["calm", "Reducir animaciones"]].map(([k, t]) =>
        <label className="check" key={k}><input type="checkbox" checked={prefs[k]} onChange={ev => setPrefs({ ...prefs, [k]: ev.target.checked })} /> {t}</label>)}
      <p><a href="./admin.html">Entrar al panel ADMIN</a></p>
    </>;
    if (error) return <p className="empty">No se pudo cargar el contenido. Recarga la página.</p>;
    if (!seasons || !episodes) return <p className="empty">Cargando…</p>;

    if (page === "ep") {
      const e = episodes.find(x => x.id === id), s = seasons.find(x => x.id === e?.seasonId);
      if (!s) return <p className="empty">Este episodio no está disponible.</p>;
      return <article className="detail">
        <div className="shot"><Thumb url={e.thumbUrl} /></div>
        <div>
          <h1>{e.title}</h1>
          <p className="muted">{s.name} (temporada {s.number}), episodio {e.number}</p>
          <p className="muted">Estreno: {fecha(e.date)}</p>
          <p className="desc">{e.description}</p>
          {/^https:\/\//i.test(e.zipUrl) && <a className="btn" href={e.zipUrl} target="_blank" rel="noopener noreferrer">{cfg.buttonText || "DESCARGAR ZIP"}</a>}
        </div>
      </article>;
    }
    if (page === "buscar") {
      const found = episodes.filter(e => seasons.some(s => s.id === e.seasonId)
        && e.title.toLowerCase().includes(q.text.trim().toLowerCase())
        && (!q.num || e.number === Number(q.num))
        && (!q.season || e.seasonId === q.season));
      return <>
        <h1>Buscar episodios</h1>
        <div className="filters">
          <input type="search" placeholder="Nombre del capítulo" {...field("text")} />
          <input type="number" min="0" placeholder="N.º de episodio" {...field("num")} />
          <select {...field("season")}><option value="">Todas las temporadas</option>
            {seasons.map(s => <option key={s.id} value={s.id}>Temporada {s.number}: {s.name}</option>)}</select>
        </div>
        <div className="grid">{found.map(e => <Card key={e.id} e={e} />)}</div>
        {!found.length && <p className="empty">No hay episodios con esos datos.</p>}
      </>;
    }
    return <>
      <section className="hero"><h1>{cfg.heroTitle || "Todos los episodios"}</h1><p>{cfg.heroText}</p></section>
      {seasons.map(s => <section key={s.id}>
        <h2>Temporada {s.number}: {s.name}</h2>
        <div className="grid">{episodes.filter(e => e.seasonId === s.id).map(e => <Card key={e.id} e={e} />)}</div>
      </section>)}
      {!seasons.length && <p className="empty">Pronto habrá temporadas aquí.</p>}
      <footer>{cfg.footer}</footer>
    </>;
  }

  return <>
    <header><a href="#inicio" className="brand">LRDG-TV</a></header>
    <main>{content()}</main>
    <nav aria-label="Principal">{Object.entries(icons).map(([k, i]) =>
      <a key={k} href={"#" + k} aria-label={k}><svg viewBox="0 0 24 24">{i}</svg></a>)}</nav>
  </>;
}
createRoot(document.getElementById("root")).render(<App />);
