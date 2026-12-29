import { useEffect, useRef, useState } from "react";
import { leerVideo, apiYouTube, mp4Archive } from "./video.js";

const reloj = (s = 0) => {
  s = Math.floor(s);
  const m = Math.floor(s / 60);
  return `${m >= 60 ? Math.floor(m / 60) + ":" : ""}${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const leerGuardado = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export default function Reproductor({ item, siguiente }) {
  const video = leerVideo(item.url);
  const clave = `visto-${item.id}`;
  const [iniciado, setIniciado] = useState(false);
  const [e, setE] = useState({ tiempo: 0, total: 0, sonando: false, mudo: false });
  const [vel, setVel] = useState(1);
  const [respaldo, setRespaldo] = useState(false);
  const caja = useRef(null);
  const pantalla = useRef(null);
  const api = useRef(null);

  useEffect(() => {
    if (!iniciado) return;
    let vivo = true, reloj_, player;
    const inicio = leerGuardado(clave);
    const actualizar = (datos) => {
      if (!vivo) return;
      setE(datos);
      if (datos.tiempo > 5) guardar(clave, datos.total - datos.tiempo < 30 ? 0 : datos.tiempo);
    };

    (async () => {
      const hueco = document.createElement(video.tipo === "youtube" ? "div" : "video");
      pantalla.current.appendChild(hueco);
      if (video.tipo === "youtube") {
        await apiYouTube();
        if (!vivo) return;
        player = new window.YT.Player(hueco, {
          videoId: video.id,
          playerVars: { controls: 0, autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(inicio) },
          events: {
            onError: () => setRespaldo(true),
            onReady: () => {
              api.current = {
                alternar: () => (player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo()),
                ir: (t) => player.seekTo(t, true),
                silencio: () => (player.isMuted() ? player.unMute() : player.mute()),
                velocidad: (v) => player.setPlaybackRate(v),
              };
              reloj_ = setInterval(() => actualizar({
                tiempo: player.getCurrentTime(), total: player.getDuration(),
                sonando: player.getPlayerState() === 1, mudo: player.isMuted(),
              }), 500);
            },
          },
        });
      } else {
        const src = await mp4Archive(video);
        if (!vivo) return;
        const leer = () => actualizar({ tiempo: hueco.currentTime, total: hueco.duration || 0, sonando: !hueco.paused, mudo: hueco.muted });
        ["timeupdate", "play", "pause", "volumechange", "loadedmetadata"].forEach((n) => hueco.addEventListener(n, leer));
        hueco.addEventListener("loadedmetadata", () => { hueco.currentTime = inicio; }, { once: true });
        hueco.onerror = () => setRespaldo(true);
        hueco.onclick = () => api.current.alternar();
        hueco.playsInline = true;
        hueco.src = src;
        api.current = {
          alternar: () => (hueco.paused ? hueco.play() : hueco.pause()),
          ir: (t) => { hueco.currentTime = t; },
          silencio: () => { hueco.muted = !hueco.muted; },
          velocidad: (v) => { hueco.playbackRate = v; },
        };
        hueco.play().catch(() => {});
      }
    })().catch(() => vivo && setRespaldo(true));

    return () => {
      vivo = false;
      clearInterval(reloj_);
      player?.destroy();
      api.current = null;
      pantalla.current?.replaceChildren();
    };
  }, [iniciado]);

  if (respaldo) return <iframe className="foto" src={video.embed} title={item.titulo} allowFullScreen />;

  const completa = () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    caja.current.requestFullscreen?.().then(() => window.screen.orientation?.lock?.("landscape").catch(() => {})).catch(() => {});
  };

  return (
    <div className="reproductor" ref={caja}>
      <div className="pantalla">
        <div ref={pantalla} />
        {!iniciado && (
          <button className="portada" onClick={() => setIniciado(true)} aria-label={`Reproducir ${item.titulo}`}>
            <img src={item.imagen || video.miniatura} alt="" />
            <span>▶</span>
          </button>
        )}
      </div>
      <input type="range" aria-label="Avance" min="0" max={e.total || 1} step="1" value={e.tiempo}
        onChange={(ev) => { api.current?.ir(Number(ev.target.value)); setE({ ...e, tiempo: Number(ev.target.value) }); }} />
      <div className="controles">
        <button onClick={() => (iniciado ? api.current?.alternar() : setIniciado(true))}>{e.sonando ? "Pausa" : "Ver"}</button>
        <button onClick={() => api.current?.ir(Math.max(0, e.tiempo - 10))}>-10 s</button>
        <button onClick={() => api.current?.ir(e.tiempo + 10)}>+10 s</button>
        <span>{reloj(e.tiempo)} / {e.total ? reloj(e.total) : item.duracion || "--:--"}</span>
        <button onClick={() => api.current?.silencio()}>{e.mudo ? "Activar sonido" : "Silenciar"}</button>
        <select aria-label="Velocidad" value={vel} onChange={(ev) => { setVel(Number(ev.target.value)); api.current?.velocidad(Number(ev.target.value)); }}>
          {[0.75, 1, 1.25, 1.5, 2].map((v) => <option key={v} value={v}>{v}x</option>)}
        </select>
        <button onClick={completa}>Pantalla completa</button>
        {siguiente && <a href={siguiente}>Siguiente episodio</a>}
      </div>
    </div>
  );
}
