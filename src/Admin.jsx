import { useState } from "react";
import { leer, guardar, subirImagen } from "./github.js";
import { leerVideo, duracion } from "./video.js";

// Cambia tu contraseña de números aquí
const PIN = "1234";

const vacio = {
  capitulos: { titulo: "", temporada: 1, episodio: 1, seccion: "nuevos", url: "", imagen: "", duracion: "", texto: "" },
  noticias: { titulo: "", imagen: "", texto: "" },
};
const etiquetas = { seccion: "Sección", titulo: "Nombre o título", temporada: "Temporada", episodio: "Número de episodio", url: "URL de YouTube o Internet Archive", duracion: "Duración (automática)", imagen: "Miniatura o imagen (URL, opcional)", texto: "Descripción" };

export default function Admin({ alGuardar }) {
  const [pin, setPin] = useState("");
  const [dentro, setDentro] = useState(false);
  const [conexion, setConexion] = useState({
    usuario: location.hostname.endsWith(".github.io") ? location.hostname.split(".")[0] : "",
    repo: location.pathname.split("/")[1] || "",
    token: "",
  });
  const [repo, setRepo] = useState(null);
  const [tipo, setTipo] = useState("capitulos");
  const [form, setForm] = useState(vacio.capitulos);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function intentar(accion) {
    setOcupado(true);
    try { await accion(); } catch (e) { setAviso(e.message); }
    setOcupado(false);
  }

  const nuevo = (t, datos) => {
    if (t === "noticias") return vacio.noticias;
    const ultimo = [...datos.capitulos].sort((a, b) => b.temporada - a.temporada || b.episodio - a.episodio)[0];
    return ultimo ? { ...vacio.capitulos, temporada: ultimo.temporada, episodio: ultimo.episodio + 1 } : vacio.capitulos;
  };

  const conectar = () => intentar(async () => {
    const r = await leer(conexion);
    setRepo(r);
    setForm(nuevo(tipo, r.datos));
    setAviso("");
  });

  async function subir(lista, mensaje) {
    const datos = { ...repo.datos, [tipo]: lista };
    const sha = await guardar(conexion, datos, repo.sha);
    setRepo({ datos, sha });
    alGuardar(datos);
    setForm(nuevo(tipo, datos));
    setAviso(mensaje + " La página pública cambia en 1 o 2 minutos.");
  }

  async function calcular() {
    const video = leerVideo(form.url);
    if (!video) return setAviso("Esa URL no es de YouTube ni de Internet Archive.");
    setAviso("Calculando duración...");
    try {
      const d = await duracion(video);
      setForm((f) => ({ ...f, duracion: d }));
      setAviso("");
    } catch {
      setAviso("No se pudo leer la duración. Escríbela a mano.");
    }
  }

  const elegirFoto = (archivo) => archivo && intentar(async () => {
    setAviso("Subiendo miniatura...");
    const foto = await createImageBitmap(archivo);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.min(960, foto.width);
    lienzo.height = Math.round((foto.height * lienzo.width) / foto.width);
    lienzo.getContext("2d").drawImage(foto, 0, 0, lienzo.width, lienzo.height);
    const imagen = await subirImagen(conexion, lienzo.toDataURL("image/jpeg", 0.85).split(",")[1]);
    setForm((f) => ({ ...f, imagen }));
    setAviso("Miniatura subida. Pulsa Publicar o Guardar cambios.");
  });

  const enviar = (e) => {
    e.preventDefault();
    if (tipo === "capitulos" && !leerVideo(form.url)) return setAviso("Pon una URL válida de YouTube o Internet Archive.");
    const item = { ...form, id: form.id || Date.now(), fecha: form.fecha || new Date().toISOString() };
    if (tipo === "capitulos") Object.assign(item, { temporada: Number(form.temporada), episodio: Number(form.episodio) });
    intentar(() => subir([item, ...repo.datos[tipo].filter((x) => x.id !== item.id)], "Guardado."));
  };

  if (!dentro) return (
    <form onSubmit={(e) => { e.preventDefault(); pin === PIN ? (setDentro(true), setAviso("")) : setAviso("Contraseña incorrecta."); }}>
      <h2>Admin</h2>
      <label>Contraseña<input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
      <button>Entrar</button>
      <p role="status">{aviso}</p>
    </form>
  );

  if (!repo) return (
    <form onSubmit={(e) => { e.preventDefault(); conectar(); }}>
      <h2>Conectar GitHub</h2>
      {[["usuario", "Usuario"], ["repo", "Repositorio"], ["token", "Token"]].map(([k, t]) => (
        <label key={k}>{t}<input required type={k === "token" ? "password" : "text"} autoCapitalize="none" value={conexion[k]} onChange={(e) => setConexion({ ...conexion, [k]: e.target.value.trim() })} /></label>
      ))}
      <button disabled={ocupado}>Conectar</button>
      <p role="status">{aviso}</p>
    </form>
  );

  return (
    <>
      <h2>Admin</h2>
      {["capitulos", "noticias"].map((t) => (
        <button key={t} className={t === tipo ? "" : "suave"} onClick={() => { setTipo(t); setForm(nuevo(t, repo.datos)); setAviso(""); }}>
          {t === "capitulos" ? "Episodios" : "Noticias"}
        </button>
      ))}
      <form onSubmit={enviar}>
        {Object.keys(vacio[tipo]).map((k) => (
          <label key={k}>{etiquetas[k]}
            {k === "seccion" ? (
              <select value={form[k]} onChange={(e) => setForm({ ...form, seccion: e.target.value })}>
                <option value="nuevos">Automática (nuevos y repeticiones)</option>
                <option value="exclusivo">Contenido exclusivo</option>
              </select>
            ) : k === "texto" ? (
              <textarea rows="4" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            ) : (
              <input required={["titulo", "url", "temporada", "episodio"].includes(k)} type={k === "temporada" || k === "episodio" ? "number" : "text"} min="1"
                value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} onBlur={k === "url" ? calcular : undefined} />
            )}
          </label>
        ))}
        <label>Elegir miniatura del teléfono
          <input type="file" accept="image/*" onChange={(e) => { elegirFoto(e.target.files[0]); e.target.value = ""; }} />
        </label>
        <button disabled={ocupado}>{form.id ? "Guardar cambios" : "Publicar"}</button>
        {form.id && <button type="button" className="suave" onClick={() => setForm(nuevo(tipo, repo.datos))}>Cancelar</button>}
        <p role="status">{aviso}</p>
      </form>
      {repo.datos[tipo].map((x) => (
        <div className="gestion" key={x.id}>
          <span>{tipo === "capitulos" && `T${x.temporada} E${x.episodio}: `}{x.titulo}</span>
          <button className="suave" onClick={() => { setForm({ ...vacio[tipo], ...x }); window.scrollTo(0, 0); }}>Editar</button>
          <button className="suave" disabled={ocupado} onClick={() => window.confirm(`¿Borrar "${x.titulo}"?`) && intentar(() => subir(repo.datos[tipo].filter((y) => y.id !== x.id), "Borrado."))}>Borrar</button>
        </div>
      ))}
    </>
  );
}
