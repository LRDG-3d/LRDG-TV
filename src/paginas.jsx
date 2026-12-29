import Reproductor from "./Reproductor.jsx";
import { leerVideo } from "./video.js";
import { useState } from "react";
import { Foto, Info, Rejilla, ListaNoticias, ListaEpisodios, dia, Principal } from "./componentes.jsx";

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
    <div className="oscuro">
      <h2>Capítulos</h2>
      <input type="search" placeholder="Buscar capítulo" aria-label="Buscar capítulo"
        value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      {capitulos.length && !lista.length ? <p>No hay capítulos con ese nombre.</p> : <ListaEpisodios lista={lista} />}
    </div>
  );
}

export function Detalle({ item, volver, nombre, otros }) {
  if (!item) return <p>No se encontró. <a href={volver}>Volver a {nombre}</a></p>;
  const orden = [...(otros || [])].sort((a, b) => a.temporada - b.temporada || a.episodio - b.episodio);
  const siguiente = orden[orden.findIndex((c) => c.id === item.id) + 1];
  const orden = [...(otros || [])].sort((a, b) => a.temporada - b.temporada || a.episodio - b.episodio);
  const sig = otros && orden[orden.findIndex((c) => c.id === item.id) + 1];
  return (
    <article className={otros ? "oscuro" : undefined}>
      <a className="volver" href={volver}>Volver a {nombre}</a>
      {leerVideo(item.url) ? (
        <Reproductor key={item.id} item={item} siguiente={sig && `#/capitulos/${sig.id}`} />
      ) : (
        <Foto item={item} />
      )}
      {otros ? (
        <>
          <p className="serie">La Rosa de Capítulos</p>
          <h1 className="titulo">{item.titulo}</h1>
          <h3>Descripción</h3>
          <p className="descripcion">{item.texto || "Este episodio todavía no tiene descripción."}</p>
          <small>Temporada {item.temporada}, episodio {item.episodio}. Publicado el {dia(item.fecha)}.</small>
          <h2>Más capítulos</h2>
          <ListaEpisodios lista={otros.filter((c) => c.id !== item.id).slice(0, 6)} />
        </>
      ) : (
        <>
          <Info item={item} />
          <p>{item.texto}</p>
        </>
      )}
    </article>
  );
}
