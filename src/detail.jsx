import { useState } from "react";
import { Thumb } from "./common.jsx";

const load = () => { try { return JSON.parse(localStorage.getItem("watched")) || []; } catch { return []; } };

const Hero = ({ url, children }) => (
  <div className="stage">
    {url && <div className="ambient" style={{ backgroundImage: `url("${url}")` }} />}
    <div className="poster">
      <Thumb url={url} />
      <button className="round" aria-label="Volver" onClick={() => history.back()}>←</button>
    </div>
    <div className="info">{children}</div>
  </div>
);

export function SeasonView({ season, seasons, episodes }) {
  const list = episodes.filter(e => e.seasonId === season.id);
  const watched = load();
  return (
    <Hero url={season.thumbUrl || list.find(e => e.thumbUrl)?.thumbUrl}>
      <h1>{season.name}</h1>
      <select className="picker" aria-label="Temporada" value={season.id} onChange={ev => { location.hash = "temporada/" + ev.target.value; }}>
        {seasons.map(s => <option key={s.id} value={s.id}>Temporada {s.number}</option>)}
      </select>
      {season.description && <p className="desc">{season.description}</p>}
      <h2>{list.length} {list.length === 1 ? "episodio" : "episodios"}</h2>
      <div className="eplist">
        {list.map(e => (
          <a key={e.id} href={"#ep/" + e.id}>
            <div className="shot"><Thumb url={e.thumbUrl} number={e.number} title={e.title} /><span className="badge">E{e.number}</span></div>
            <div>
              <h3>{e.title}{watched.includes(e.id) && " ✓"}</h3>
              <p>{e.description}</p>
            </div>
          </a>
        ))}
      </div>
    </Hero>
  );
}

export function EpisodeView({ episode: e, season, episodes, buttonText }) {
  const [watched, setWatched] = useState(load);
  const [msg, setMsg] = useState("");
  const seen = watched.includes(e.id);

  function toggle() {
    const next = seen ? watched.filter(x => x !== e.id) : [...watched, e.id];
    setWatched(next);
    try { localStorage.setItem("watched", JSON.stringify(next)); } catch {}
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: e.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setMsg("Enlace copiado."); }
    } catch {}
  }

  return (
    <Hero url={e.thumbUrl || season.thumbUrl}>
      <select className="picker" aria-label="Episodio" value={e.id} onChange={ev => { location.hash = "ep/" + ev.target.value; }}>
        {episodes.filter(x => x.seasonId === season.id).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
      <p className="muted"><a href={"#temporada/" + season.id}>T{season.number}</a> • E{e.number}</p>
      {/^https:\/\//i.test(e.zipUrl) && <a className="pill" href={e.zipUrl} target="_blank" rel="noopener noreferrer">⬇ {buttonText || "DESCARGAR ZIP"}</a>}
      <div className="actions">
        <button onClick={toggle} aria-pressed={seen}><i>✓</i>{seen ? "Visto" : "Marcar como visto"}</button>
        <button onClick={share}><i>↗</i>Compartir</button>
      </div>
      <p role="status">{msg}</p>
      {e.description && <p className="desc">{e.description}</p>}
    </Hero>
  );
}
