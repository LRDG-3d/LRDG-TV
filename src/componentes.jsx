import { leerVideo } from "./video.js";

export const dia = (f) =>
  new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

export function Foto({ item }) {
  const src = item.imagen || leerVideo(item.url)?.miniatura;
  return src ? <img className="foto" src={src} alt={item.titulo} loading="lazy" /> : <span className="foto" />;
}

export function Info({ item }) {
  return (
    <>
      <h3>{item.titulo}</h3>
      {item.episodio && <small>Temporada {item.temporada}, episodio {item.episodio}{item.duracion && ` (${item.duracion})`}</small>}
      <small>{dia(item.fecha)}</small>
    </>
  );
}

export function Rejilla({ lista }) {
  if (!lista.length) return <p>Todavía no hay capítulos.</p>;

  return (
    <div className="rejilla">
      {lista.map((c) => (
        <a key={c.id} href={`#/capitulos/${c.id}`}>
          <Foto item={c} />
          <Info item={c} />
        </a>
      ))}
    </div>
  );
}

export function ListaNoticias({ lista }) {
  return lista.map((n) => (
    <a className="fila" key={n.id} href={`#/noticias/${n.id}`}>
      <Foto item={n} />
      <div><Info item={n} /></div>
    </a>
  ));
}

export function Principal({ noticia }) {
  if (!noticia) return <p>Todavía no hay noticias.</p>;
  return (
    <a className="principal" href={`#/noticias/${noticia.id}`}>
      <Foto item={noticia} />
      <Info item={noticia} />
    </a>
  );
}

export function ListaEpisodios({ lista }) {
  if (!lista.length) return <p>Todavía no hay capítulos.</p>;
  return lista.map((c) => (
    <a className="episodio" key={c.id} href={`#/capitulos/${c.id}`}>
      <div className="miniatura">
        <Foto item={c} />
        <span className="play" />
        {c.duracion && <span className="tiempo">{c.duracion} min</span>}
      </div>
      <div className="datos">
        <h3>{c.titulo}</h3>
        <small>Temporada {c.temporada}, episodio {c.episodio}</small>
      </div>
    </a>
  ));
}
