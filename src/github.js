const direccion = ({ usuario, repo }, ruta) => `https://api.github.com/repos/${usuario}/${repo}/contents/${ruta}`;

async function pedir(c, opciones = {}, ruta) {
  const r = await fetch(direccion(c, ruta) + (opciones.method ? "" : "?ref=main"), {
    ...opciones,
    cache: "no-store",
    headers: { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json" },
  });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}. Revisa usuario, repositorio y token.`);
  return r.json();
}

export async function subirImagen(c, content) {
  const nombre = `miniaturas/${Date.now()}.jpg`;
  await pedir(c, { method: "PUT", body: JSON.stringify({ message: "Subir miniatura", content, branch: "main" }) }, `public/${nombre}`);
  return nombre;
}
