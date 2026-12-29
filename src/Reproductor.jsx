import { useEffect, useRef, useState } from "react";
import { leerVideo, mp4Archive } from "./video.js";

const reloj = (s) => {
  s = Math.floor(s || 0);
  const m = Math.floor(s / 60), dos = (n) => String(n).padStart(2, "0");
  return `${m >= 60 ? `${Math.floor(m / 60)}:${dos(m % 60)}` : m}:${dos(s % 60)}`;
};

const ICONOS = {
  ver: "M8 5v14l11-7z",
  pausa: "M6 5h4v14H6zM14 5h4v14h-4z",
  sig: "M6 5l9 7-9 7zM16 5h3v14h-3z",
  sonido: "M3 9v6h4l5 5V4L7 9zm12-1v8a4.5 4.5 0 000-8z",
  mudo: "M3 9v6h4l5 5V4L7 9zm12 1l1.400-1.400L19 11l2.600-2.400L23 10l-2.500 2 2.500 2-1.400 1.400L19 13l-2.600 2.400L15 14l2.500-2z",
  mini: "M3 5h18v14H3zm2 2v10h14V7zm6 4h7v5h-7z",
  grande: "M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z",
};
const Icono = ({ n }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d={ICONOS[n]} /></svg>;

function ReproductorPropio({ item, video, siguiente }) {
  const [src, setSrc] = useState("");
  const [fallo, setFallo] = useState(false);
  const [e, setE] = useState({ t: 0, total: 0, cargado: 0, sonando: false, mudo: false, espera: false });
  const [visible, setVisible] = useState(true);
  const [vel, setVel] = useState(1);
  const v = useRef(null);
  const caja = useRef(null);
  const temporizador = useRef(0);
  const ultimoToque = useRef(0);
  const clave = `visto-${item.id}`;

  useEffect(() => {
    mp4Archive(video).then(setSrc).catch(() => setFallo(true));
    return () => clearTimeout(temporizador.current);
  }, []);

  const mostrar = () => {
    setVisible(true);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setVisible(false), 3000);
  };

  const leer = (ev) => {
    const x = v.current;
    if (!x) return;
    const b = x.buffered;
    setE({ t: x.currentTime, total: x.duration || 0, cargado: b.length ? b.end(b.length - 1) : 0, sonando: !x.paused, mudo: x.muted, espera: ev.type === "waiting" });
    try {
      if (x.currentTime > 5) localStorage.setItem(clave, x.duration - x.currentTime < 30 ? 0 : x.currentTime);
    } catch { /* sin almacenamiento */ }
  };

  const retomar = () => {
    try { v.current.currentTime = Number(localStorage.getItem(clave)) || 0; } catch { /* sin almacenamiento */ }
  };

  const alternar = () => { v.current.paused ? v.current.play().catch(() => {}) : v.current.pause(); mostrar(); };
  const saltar = (s) => { v.current.currentTime += s; mostrar(); };

  const tocar = (ev) => {
    const ahora = Date.now();
    const zona = (ev.clientX - ev.currentTarget.getBoundingClientRect().left) / ev.currentTarget.clientWidth;
    if (ahora - ultimoToque.current < 300 && (zona < 0.35 || zona > 0.65)) saltar(zona < 0.5 ? -10 : 10);
    else if (visible && e.sonando) setVisible(false);
    else mostrar();
    ultimoToque.current = ahora;
  };

  const completa = () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (!caja.current.requestFullscreen) return v.current.webkitEnterFullscreen?.();
    caja.current.requestFullscreen().then(() => window.screen.orientation?.lock?.("landscape")).catch(() => {});
  };

  if (fallo) return <iframe className="foto" src={video.embed} title={item.titulo} allowFullScreen />;

  const pct = (n) => (e.total ? (n / e.total) * 100 : 0);
  const ver = visible || !e.sonando;

  return (
    <div className={ver ? "rp" : "rp oculto"} ref={caja} onPointerMove={(ev) => ev.pointerType === "mouse" && mostrar()}>
      <video ref={v} src={src || undefined} poster={item.imagen || video.miniatura} playsInline preload="metadata"
        onClick={tocar} onLoadedMetadata={(ev) => { retomar(); leer(ev); }} onTimeUpdate={leer} onProgress={leer}
        onPlay={(ev) => { leer(ev); mostrar(); }} onPause={leer} onPlaying={leer} onWaiting={leer} onVolumeChange={leer}
        onError={() => src && setFallo(true)} />
      {e.espera && <div className="rp-cargando" aria-label="Cargando" />}
      {ver && !e.espera && <button className="rp-centro" onClick={alternar} aria-label={e.sonando ? "Pausar" : "Reproducir"}><Icono n={e.sonando ? "pausa" : "ver"} /></button>}
      <div className="rp-barra">
        <input type="range" aria-label="Avance" min="0" max={e.total || 1} step="0.1" value={e.t}
          style={{ background: `linear-gradient(90deg,#0fbdee ${pct(e.t)}%,#fff8 ${pct(e.t)}% ${pct(e.cargado)}%,#fff3 ${pct(e.cargado)}%)` }}
          onChange={(ev) => { v.current.currentTime = Number(ev.target.value); mostrar(); }} />
        <div className="rp-botones">
          <button onClick={alternar} aria-label={e.sonando ? "Pausar" : "Reproducir"}><Icono n={e.sonando ? "pausa" : "ver"} /></button>
          {siguiente && <a href={siguiente} aria-label="Siguiente episodio"><Icono n="sig" /></a>}
          <button onClick={() => { v.current.muted = !v.current.muted; mostrar(); }} aria-label="Sonido"><Icono n={e.mudo ? "mudo" : "sonido"} /></button>
          <span>{reloj(e.t)} / {e.total ? reloj(e.total) : item.duracion || "0:00"}</span>
          <select aria-label="Velocidad" value={vel} onChange={(ev) => { const n = Number(ev.target.value); setVel(n); v.current.playbackRate = n; mostrar(); }}>
            {[0.75, 1, 1.25, 1.5, 2].map((n) => <option key={n} value={n}>{n}x</option>)}
          </select>
          {document.pictureInPictureEnabled && <button onClick={() => v.current.requestPictureInPicture().catch(() => {})} aria-label="Ventana flotante"><Icono n="mini" /></button>}
          <button onClick={completa} aria-label="Pantalla completa"><Icono n="grande" /></button>
        </div>
      </div>
    </div>
  );
}

export default function Reproductor(props) {
  const video = leerVideo(props.item.url);
  // YouTube no permite poner controles encima de su reproductor, así que se usa el suyo
  if (video.tipo === "youtube") return <iframe className="foto" src={`${video.embed}?playsinline=1&rel=0`} title={props.item.titulo} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen />;
  return <ReproductorPropio {...props} video={video} />;
}
