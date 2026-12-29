import { useEffect, useState } from "react";
import Admin from "./Admin.jsx";
import { dia } from "./componentes.jsx";
import { Inicio, Noticias, Capitulos, Detalle } from "./paginas.jsx";

const porFecha = (a, b) => new Date(b.fecha) - new Date(a.fecha);
export default function App() {
  const [ruta, setRuta] = useState(window.location.hash);

  const [datos, setDatos] = useState({ capitulos: [], noticias: [] });
  const capitulos = [...datos.capitulos].sort(porFecha);
  const noticias = [...datos.noticias].sort(porFecha);
  const ultimo = [...capitulos, ...noticias].sort(porFecha)[0];

  useEffect(() => {
    fetch(`./contenido.json?t=${Date.now()}`)
      .then((r) => r.json())
      .then(setDatos)
      .catch(() => console.error("No se pudo cargar contenido.json"));
  }, []);

  useEffect(() => {
    const cambiar = () => {
      setRuta(window.location.hash);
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
    <a href={`#/${destino}`} className={seccion === destino ? "activo" : ""}>{texto}</a>
  );

  return (
    <>
      <header>
        <div className="ancho">
          <h1>La Rosa<br />de Capítulos</h1>
          {ultimo && (
            <p className="fecha">
              Actualizado el {dia(ultimo.fecha)} a las{" "}
              {new Date(ultimo.fecha).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}
            </p>
          )}
        </div>
      </header>
      <nav>
        <div className="ancho">
          {enlace("", "Inicio")}
          {enlace("noticias", "Noticias")}
          {enlace("capitulos", "Capítulos")}
        </div>
      </nav>
      <main className="ancho">{pagina}</main>
      <footer>
        <div className="ancho">La Rosa de Capítulos. Página hecha por fans, sin relación oficial con la televisora. <a href="./capitulos/">Lista de capítulos</a></div>
      </footer>
    </>
  );
}
