import { useEffect, useState } from "react";
import { subirImagen } from "./github.js";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";
import { leerVideo, duracion } from "./video.js";

const vacio = {
  capitulos: { titulo: "", temporada: 1, episodio: 1, seccion: "nuevos", url: "", imagen: "", duracion: "", texto: "" },
  noticias: { titulo: "", imagen: "", texto: "" },
};
const etiquetas = { seccion: "Sección", titulo: "Nombre o título", temporada: "Temporada", episodio: "Número de episodio", url: "URL de YouTube o Internet Archive", duracion: "Duración (automática)", imagen: "Miniatura o imagen (URL, opcional)", texto: "Descripción" };

export default function Admin({ alGuardar }) {
  const [acceso, setAcceso] = useState({ correo: "", clave: "" });
  const [usuario, setUsuario] = useState(undefined);
  const [conexion, setConexion] = useState({
    usuario: location.hostname.endsWith(".github.io") ? location.hostname.split(".")[0] : "LRDG-3d",
    repo: location.pathname.split("/")[1] || "LRDG-TV",
    token: "",
  });
  const [datos, setDatos] = useState(null);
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

  async function cargar() {
    const [capitulos, noticias] = await Promise.all(["capitulos", "noticias"].map(async (t) =>
      (await getDocs(collection(db, t))).docs.map((d) => d.data()).sort((a, b) => new Date(b.fecha) - new Date(a.fecha))));
    const todo = { capitulos, noticias };
    setDatos(todo);
    alGuardar({ capitulos: capitulos.filter((x) => x.publicado), noticias: noticias.filter((x) => x.publicado) });
    return todo;
  }

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUsuario(u);
    setDatos(null);
    if (!u) return;
    try {
      const guardada = await getDoc(doc(db, "privado", "github"));
      if (guardada.exists()) setConexion(guardada.data());
      setForm(nuevo("capitulos", await cargar()));
      setTipo("capitulos");
    } catch (e) {
      setAviso(`${e.message} Revisa las reglas. Tu UID es: ${u.uid}`);
    }
  }), []);

  const entrar = () => intentar(async () => {
    await signInWithEmailAndPassword(auth, acceso.correo, acceso.clave);
    setAviso("");
  });

  const guardarConexion = () => intentar(async () => {
    await setDoc(doc(db, "privado", "github"), conexion);
    setAviso("Conexión con GitHub guardada.");
  });

  const escribir = (item, mensaje) => intentar(async () => {
    await setDoc(doc(db, tipo, String(item.id)), item);
    setForm(nuevo(tipo, await cargar()));
    setAviso(mensaje);
  });

  const borrar = (x) => intentar(async () => {
    await deleteDoc(doc(db, tipo, String(x.id)));
    setForm(nuevo(tipo, await cargar()));
    setAviso("Borrado.");
  });

  const importar = () => intentar(async () => {
    const viejo = await (await fetch(`./contenido.json?t=${Date.now()}`)).json();
    for (const t of ["capitulos", "noticias"])
      for (const x of viejo[t] || []) await setDoc(doc(db, t, String(x.id)), { ...x, publicado: true });
    await cargar();
    setAviso("Contenido anterior importado.");
  });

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
    setAviso("Miniatura subida. Ahora guarda el formulario.");
  });

  const enviar = (e) => {
    e.preventDefault();
    if (tipo === "capitulos" && !leerVideo(form.url)) return setAviso("Pon una URL válida de YouTube o Internet Archive.");
    const item = { ...form, id: form.id || Date.now(), fecha: form.fecha || new Date().toISOString() };
    if (tipo === "capitulos") Object.assign(item, { temporada: Number(form.temporada), episodio: Number(form.episodio) });
    item.publicado = Boolean(form.publicado);
    escribir(item, item.publicado ? "Cambios guardados." : "Borrador guardado. Pulsa Publicar en la lista.");
  };

  if (usuario === undefined) return <p>Cargando...</p>;

  if (!usuario) return (
    <form onSubmit={(e) => { e.preventDefault(); entrar(); }}>
      <h2>Iniciar sesión</h2>
      <label>Correo<input required type="email" autoComplete="username" value={acceso.correo} onChange={(e) => setAcceso({ ...acceso, correo: e.target.value })} /></label>
      <label>Contraseña<input required type="password" autoComplete="current-password" value={acceso.clave} onChange={(e) => setAcceso({ ...acceso, clave: e.target.value })} /></label>
      <button disabled={ocupado}>Entrar</button>
      <p role="status">{aviso}</p>
    </form>
  );

  if (!datos) return (
    <>
      <p role="status">{aviso || "Cargando..."}</p>
      <button className="suave" onClick={() => signOut(auth)}>Cerrar sesión</button>
    </>
  );

  return (
    <>
      <h2>Admin</h2>
      <button className="suave" onClick={() => signOut(auth)}>Cerrar sesión</button>
      <details>
        <summary>GitHub (solo para miniaturas)</summary>
        {[["usuario", "Usuario"], ["repo", "Repositorio"], ["token", "Token"]].map(([k, t]) => (
          <label key={k}>{t}<input type={k === "token" ? "password" : "text"} autoCapitalize="none" value={conexion[k]} onChange={(e) => setConexion({ ...conexion, [k]: e.target.value.trim() })} /></label>
        ))}
        <button type="button" disabled={ocupado} onClick={guardarConexion}>Guardar conexión</button>
      </details>
      {!datos.capitulos.length && !datos.noticias.length && <button disabled={ocupado} onClick={importar}>Importar contenido anterior</button>}
      {["capitulos", "noticias"].map((t) => (
        <button key={t} className={t === tipo ? "" : "suave"} onClick={() => { setTipo(t); setForm(nuevo(t, datos)); setAviso(""); }}>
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
        <button disabled={ocupado}>{form.id ? "Guardar cambios" : "Guardar borrador"}</button>
        {form.id && <button type="button" className="suave" onClick={() => setForm(nuevo(tipo, datos))}>Cancelar</button>}
        <p role="status">{aviso}</p>
      </form>
      {datos[tipo].map((x) => (
        <div className="gestion" key={x.id}>
          <span>{tipo === "capitulos" && `T${x.temporada} E${x.episodio}: `}{x.titulo}{!x.publicado && " (borrador)"}</span>
          <button className="suave" disabled={ocupado} onClick={() => escribir({ ...x, publicado: !x.publicado, fecha: x.publicado ? x.fecha : new Date().toISOString() }, x.publicado ? "Ocultado." : "Publicado.")}>{x.publicado ? "Ocultar" : "Publicar"}</button>
          <button className="suave" onClick={() => { setForm({ ...vacio[tipo], ...x }); window.scrollTo(0, 0); }}>Editar</button>
          <button className="suave" disabled={ocupado} onClick={() => window.confirm(`¿Borrar "${x.titulo}"?`) && borrar(x)}>Borrar</button>
        </div>
      ))}
    </>
  );
}
