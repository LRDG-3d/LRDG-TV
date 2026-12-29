import { leerVideo } from "./video.js";
import { useState } from "react";
import { Foto, Info, Rejilla, ListaNoticias, Principal } from "./componentes.jsx";

export function Inicio({ capitulos, noticias }) {
  return (
    <>
      <h2>Noticias del día</h2>
      <Principal noticia={noticias[0]} />
      <h2>Videos</h2>
      <Rejilla lista={capitulos.slice(0, 6)} />
      {noticias.length > 1 && <h2>Más noticias</h2>}
      <ListaNoticias lista={noticias.slice(1, 4)} />
    </>
  );
}

export function Noticias({ noticias }) {
  return (
    <>
      <h2>Noticias</h2>
      <Principal noticia={noticias[0]} />
      <ListaNoticias lista={noticias.slice(1)} />
    </>
  );
}

export function Capitulos({ capitulos }) {
  const [busqueda, setBusqueda] = useState("");
  const lista = [...capitulos].sort((a, b) => a.temporada - b.temporada || a.episodio - b.episodio).filter((c) => c.titulo.toLowerCase().includes(busqueda.toLowerCase()));
  return (
    <>
      <h2>Capítulos</h2>
      <input type="search" placeholder="Buscar capítulo" aria-label="Buscar capítulo"
        value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      {capitulos.length && !lista.length ? <p>No hay capítulos con ese nombre.</p> : <Rejilla lista={lista} />}
    </>
  );
}

export function Detalle({ item, volver, nombre }) {
  if (!item) return <p>No se encontró. <a href={volver}>Volver a {nombre}</a></p>;
  return (
    <article>
      <a className="volver" href={volver}>Volver a {nombre}</a>
      {leerVideo(item.url) ? (
        <iframe className="foto" src={leerVideo(item.url).embed} title={item.titulo} allowFullScreen />
      ) : (
        <Foto item={item} />
      )}
      <Info item={item} />
      <p>{item.texto}</p>
    </article>
  );
}
