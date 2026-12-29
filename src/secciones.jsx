import { useState } from "react";
import { Foto, dia } from "./componentes.jsx";

export function Portada({ noticias }) {
  const [i, setI] = useState(0);
  if (!noticias.length) return <p>Todavía no hay noticias.</p>;
  const n = noticias[i % noticias.length];
  const mover = (p) => setI((i + p + noticias.length) % noticias.length);
  return (
    <div className="portada-noticia">
      <a href={`#/noticias/${n.id}`}>
        <Foto item={n} />
        <h3>{n.titulo}</h3>
      </a>
      {noticias.length > 1 && (
        <>
          <button className="flecha izq" onClick={() => mover(-1)} aria-label="Noticia anterior">‹</button>
          <button className="flecha der" onClick={() => mover(1)} aria-label="Noticia siguiente">›</button>
        </>
      )}
    </div>
  );
}

export function Carrusel({ titulo, lista, vacio }) {
  return (
    <section>
      <h2 className="seccion">{titulo}</h2>
      {!lista.length && <p className="nada">{vacio}</p>}
      <div className="carrusel">
        {lista.map((c) => (
          <a className="tarjeta" key={c.id} href={`#/capitulos/${c.id}`}>
            <div className="marco">
              <Foto item={c} />
              <span className="circulo">▶</span>
              <b>{c.duracion}</b>
            </div>
            <small><em>Capítulo {c.episodio}</em> - {dia(c.fecha)}</small>
            <h3>{c.titulo}</h3>
          </a>
        ))}
      </div>
    </section>
  );
}
