import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { collection, doc, query, where } from "firebase/firestore";
import { db, fecha, Thumb, useList, useSettings } from "./common.jsx";
import "./styles.css";

const Admin = lazy(() => import("./admin.jsx"));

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

// Semana (de lunes a domingo) como semilla: misma selección para todos
function weekly(list) {
  let seed = Math.floor((Date.now() / 864e5 + 3) / 7);
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  rand(); rand(); rand(); // separa semanas consecutivas
  const a = [...list].sort((x, y) => x.id.localeCompare(y.id));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, 6);
}

const Row = ({ title, empty, children }) => (
  <section>
    <h2>{title}</h2>
    {children.length ? <div className="carousel">{children}</div> : <p className="empty">{empty}</p>}
  </section>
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
      <p><a href="#/admin">Entrar al panel ADMIN</a></p>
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
    if (page === "temporada") {
      const s = seasons.find(x => x.id === id);
      if (!s) return <p className="empty">Temporada no disponible.</p>;
      return <>
        <h1>Temporada {s.number}: {s.name}</h1>
        <div className="grid">{episodes.filter(e => e.seasonId === id).map(e => <Card key={e.id} e={e} />)}</div>
      </>;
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
    const live = episodes.filter(e => seasons.some(s => s.id === e.seasonId));
    return <>
      <section className="hero"><h1>{cfg.heroTitle || "Todos los episodios"}</h1><p>{cfg.heroText}</p></section>
      <Row title="Nuevos Episodios" empty="Aún no hay episodios.">
        {[...live].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 12).map(e => <Card key={e.id} e={e} />)}
      </Row>
      <Row title="Temporadas" empty="Pronto habrá temporadas.">
        {seasons.map(s => <a className="card" key={s.id} href={"#temporada/" + s.id}>
          <div className="shot"><Thumb url={live.find(e => e.seasonId === s.id && e.thumbUrl)?.thumbUrl} /></div>
          <h3>{s.name}</h3><p>Temporada {s.number}</p></a>)}
      </Row>
      <Row title="Episodios de la Semana" empty="Aún no hay episodios.">
        {weekly(live).map(e => <Card key={e.id} e={e} />)}
      </Row>
      <Row title="Recomendaciones" empty="Todavía no hay recomendaciones.">
        {live.filter(e => e.recommended).map(e => <Card key={e.id} e={e} />)}
      </Row>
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
function Root() {
  const [admin, setAdmin] = useState(location.hash.startsWith("#/admin"));
  useEffect(() => {
    const go = () => setAdmin(location.hash.startsWith("#/admin"));
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  return admin ? <Suspense fallback={<main>Cargando…</main>}><Admin /></Suspense> : <App />;
}
createRoot(document.getElementById("root")).render(<Root />);
