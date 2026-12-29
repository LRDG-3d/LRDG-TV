const direccion = ({ usuario, repo }, ruta = "public/contenido.json") => `https://api.github.com/repos/${usuario}/${repo}/contents/${ruta}`;

async function pedir(c, opciones = {}, ruta) {
  const r = await fetch(direccion(c, ruta) + (opciones.method ? "" : "?ref=main"), {
    ...opciones,
    cache: "no-store",
    headers: { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json" },
  });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}. Revisa usuario, repositorio y token.`);
  return r.json();
}

export async function leer(c) {
  const r = await pedir(c);
  const bytes = Uint8Array.from(atob(r.content.replace(/\n/g, "")), (x) => x.charCodeAt(0));
  return { datos: JSON.parse(new TextDecoder().decode(bytes)), sha: r.sha };
}

export async function guardar(c, datos, sha) {
  const bytes = new TextEncoder().encode(JSON.stringify(datos, null, 2));
  const content = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  const r = await pedir(c, { method: "PUT", body: JSON.stringify({ message: "Actualizar contenido", content, sha, branch: "main" }) });
  return r.content.sha;
}

export async function subirImagen(c, content) {
  const nombre = `miniaturas/${Date.now()}.jpg`;
  await pedir(c, { method: "PUT", body: JSON.stringify({ message: "Subir miniatura", content, branch: "main" }) }, `public/${nombre}`);
  return nombre;
}
