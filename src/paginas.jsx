import Reproductor from "./Reproductor.jsx";
import { leerVideo } from "./video.js";
import { useState } from "react";
import { Foto, Info, ListaNoticias, ListaEpisodios, dia } from "./componentes.jsx";
import { Portada, Carrusel } from "./secciones.jsx";

// 5 episodios al azar, iguales para todos los visitantes durante el mes
function delMes(todos, nuevos) {
  const hoy = new Date();
  const mes = `${hoy.getFullYear()}-${hoy.getMonth()}`;
  const azar = (id) => [...`${mes}:${id}`].reduce((h, x) => Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const antiguos = todos.filter((c) => !nuevos.includes(c));
  const revolver = (lista) => [...lista].sort((a, b) => azar(a.id) - azar(b.id));
  return [...revolver(antiguos), ...revolver(nuevos)].slice(0, 5);
}

export function Inicio({ capitulos, noticias }) {
  const exclusivos = capitulos.filter((c) => c.seccion === "exclusivo");
  const normales = capitulos.filter((c) => c.seccion !== "exclusivo");
  const nuevos = normales.slice(0, 5);
  return (
    <>
      <Portada noticias={noticias.slice(0, 5)} />
      <Carrusel titulo="Nuevos episodios" lista={nuevos} vacio="Todavía no hay episodios nuevos." />
      <a className="ver-mas" href="#/capitulos">Ver más capítulos</a>
      <Carrusel titulo="Repeticiones" lista={delMes(normales, nuevos)} vacio="Todavía no hay repeticiones." />
      <Carrusel titulo="Contenido exclusivo" lista={exclusivos} vacio="Todavía no hay contenido exclusivo." />
    </>
  );
}

export function Noticias({ noticias }) {
  return (
    <>
      <h2 className="seccion">Noticias</h2>
      <Portada noticias={noticias.slice(0, 5)} />
      <ListaNoticias lista={noticias} />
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
          {otros.length > 1 && <h2>Más capítulos</h2>}
          {otros.length > 1 && <ListaEpisodios lista={otros.filter((c) => c.id !== item.id).slice(0, 6)} />}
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
