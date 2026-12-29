import { useEffect, useState } from "react";
import Admin from "./Admin.jsx";
import { leerPublicados } from "./firebase.js";
import { dia } from "./componentes.jsx";
import { Inicio, Noticias, Capitulos, Detalle } from "./paginas.jsx";

const porFecha = (a, b) => new Date(b.fecha) - new Date(a.fecha);
// Pon aquí los enlaces de tus redes, por ejemplo ["Facebook", "https://facebook.com/tu-pagina"]
const REDES = [];

export default function App() {
  const [menu, setMenu] = useState(false);
  const [ruta, setRuta] = useState(window.location.hash);

  const [datos, setDatos] = useState({ capitulos: [], noticias: [] });
  const capitulos = [...datos.capitulos].sort(porFecha);
  const noticias = [...datos.noticias].sort(porFecha);
  const ultimo = [...capitulos, ...noticias].sort(porFecha)[0];

  useEffect(() => {
    leerPublicados().then(setDatos).catch((e) => console.error("No se pudo leer Firebase", e));
  }, []);

  useEffect(() => {
    const cambiar = () => {
      setRuta(window.location.hash);
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", cambiar);
    return () => window.removeEventListener("hashchange", cambiar);
  }, []);

  const [, seccion = "", id] = ruta.split("/");
  const buscar = (lista) => lista.find((x) => String(x.id) === id);

  let pagina = <Inicio capitulos={capitulos} noticias={noticias} />;
  if (seccion === "noticias") {
    pagina = id
      ? <Detalle item={buscar(noticias)} volver="#/noticias" nombre="noticias" />
      : <Noticias noticias={noticias} />;
  } else if (seccion === "capitulos") {
    pagina = id
      ? <Detalle item={buscar(capitulos)} otros={capitulos} volver="#/capitulos" nombre="capítulos" />
      : <Capitulos capitulos={capitulos} />;
  }

  if (seccion === "admin") pagina = <Admin alGuardar={setDatos} />;

  const enlace = (destino, texto) => (
    <a href={`#/${destino}`} className={seccion === destino ? "activo" : ""} onClick={() => setMenu(false)}>{texto}</a>
  );

  return (
    <>
      <header className="cabecera">
        <div className="ancho">
          <a className="marca" href="#/">La Rosa <span>de Capítulos</span></a>
          <button className="hamburguesa" onClick={() => setMenu(!menu)} aria-label="Menú" aria-expanded={menu}>{menu ? "✕" : "☰"}</button>
        </div>
        {menu && (
          <nav className="menu">
            {enlace("", "Inicio")}
            {enlace("noticias", "Noticias")}
            {enlace("capitulos", "Capítulos")}
            {ultimo && <small>Actualizado el {dia(ultimo.fecha)} a las {new Date(ultimo.fecha).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}</small>}
          </nav>
        )}
      </header>
      <main className="ancho">{pagina}</main>
      <footer className="pie">
        <div className="pie-marca">La Rosa<br />de Capítulos</div>
        {REDES.length > 0 && <p>Te invitamos a seguirnos en nuestras redes</p>}
        {REDES.map(([nombre, url]) => <a key={nombre} href={url} target="_blank" rel="noreferrer">{nombre}</a>)}
        <small>Página hecha por fans, sin relación oficial con la televisora. <a href="./capitulos/">Lista de capítulos</a></small>
      </footer>
      {capitulos[0] && !id && seccion !== "admin" && (
        <div className="barra-abajo">
          <a className="agenda" href="#/capitulos" aria-label="Todos los capítulos">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18v15H3zM3 11h18M8 3v5M16 3v5" /></svg>
          </a>
          <a className="ultimo" href={`#/capitulos/${capitulos[0].id}`}>Ver último episodio <span>▶</span></a>
        </div>
      )}
    </>
  );
}
