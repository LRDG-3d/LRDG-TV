import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { leerVideo } from "../src/video.js";

const [usuario, repo] = (process.env.GITHUB_REPOSITORY || "usuario/repo").split("/");
const raiz = `https://${usuario.toLowerCase()}.github.io/`;
const sitio = repo.toLowerCase() === `${usuario.toLowerCase()}.github.io` ? raiz : `${raiz}${repo}/`;
async function deFirebase() {
  const r = await fetch("https://firestore.googleapis.com/v1/projects/lrdg-tv/databases/(default)/documents:runQuery?key=AIzaSyDEzx6v04WeKiNeiVzincd8zrnSvIedjR0", {
    method: "POST",
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "capitulos" }], where: { fieldFilter: { field: { fieldPath: "publicado" }, op: "EQUAL", value: { booleanValue: true } } } } }),
  });
  if (!r.ok) throw new Error(`Firebase respondió ${r.status}`);
  return (await r.json()).filter((x) => x.document).map((x) =>
    Object.fromEntries(Object.entries(x.document.fields).map(([k, v]) => [k, "integerValue" in v ? Number(v.integerValue) : Object.values(v)[0]])));
}
const capitulos = await deFirebase().catch((e) => {
  console.warn(e.message);
  return JSON.parse(readFileSync("public/contenido.json", "utf8")).capitulos;
});

const esc = (t = "") => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const iso = (d) => {
  const n = String(d || "").split(":").map(Number);
  if (!d || n.some(Number.isNaN)) return undefined;
  return `PT${n.reduce((t, x) => t * 60 + x, 0)}S`;
};

const html = (titulo, descripcion, url, extra, cuerpo) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
${extra}
<style>body{font:17px/1.5 Arial,sans-serif;max-width:760px;margin:auto;padding:14px;color:#111;background:#fff}
a{color:#06799a}h1{color:#0ea5cd}img,iframe{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border:0;margin-bottom:12px}</style>
</head><body>${cuerpo}</body></html>`;

const usados = new Set();
const lista = [...capitulos]
  .sort((a, b) => a.temporada - b.temporada || a.episodio - b.episodio)
  .flatMap((c) => {
    const video = leerVideo(c.url);
    if (!video) return [];
    let slug = `temporada-${Number(c.temporada)}-episodio-${Number(c.episodio)}`;
    if (usados.has(slug)) slug += `-${Number(c.id)}`;
    usados.add(slug);
    const nombre = `${c.titulo}, temporada ${c.temporada}, episodio ${c.episodio}`;
    return [{ ...c, video: { ...video, miniatura: new URL(c.imagen || video.miniatura, sitio).href }, nombre, url: `${sitio}capitulo/${slug}/` }];
  });

const escribir = (carpeta, texto) => {
  mkdirSync(`dist/${carpeta}`, { recursive: true });
  writeFileSync(`dist/${carpeta}/index.html`, texto);
};

for (const c of lista) {
  const descripcion = c.texto || c.nombre;
  const datos = JSON.stringify({
    "@context": "https://schema.org", "@type": "VideoObject", name: c.nombre, description: descripcion,
    thumbnailUrl: c.video.miniatura, uploadDate: c.fecha, duration: iso(c.duracion), embedUrl: c.video.embed,
  }).replace(/</g, "\\u003c");
  const extra = `<meta property="og:title" content="${esc(c.nombre)}"><meta property="og:image" content="${esc(c.video.miniatura)}">
<script type="application/ld+json">${datos}</script>`;
  escribir(c.url.slice(sitio.length), html(`${c.nombre} | La Rosa de Capítulos`, descripcion, c.url, extra,
    `<a href="${sitio}">Inicio</a><h1>${esc(c.nombre)}</h1>
<iframe src="${esc(c.video.embed)}" title="${esc(c.nombre)}" allowfullscreen></iframe>
<img src="${esc(c.video.miniatura)}" alt="${esc(c.nombre)}"><p>${esc(descripcion)}</p>
<a href="${sitio}capitulos/">Ver todos los capítulos</a>`));
}

escribir("capitulos", html("Capítulos | La Rosa de Capítulos", "Lista de capítulos", `${sitio}capitulos/`, "",
  `<a href="${sitio}">Inicio</a><h1>Capítulos</h1>` +
  lista.map((c) => `<a href="${c.url}"><img src="${esc(c.video.miniatura)}" alt="${esc(c.nombre)}" loading="lazy">${esc(c.nombre)}</a><br><br>`).join("")));

writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<url><loc>${sitio}</loc></url><url><loc>${sitio}capitulos/</loc></url>
${lista.map((c) => `<url><loc>${c.url}</loc><image:image><image:loc>${esc(c.video.miniatura)}</image:loc></image:image></url>`).join("\n")}
</urlset>`);
console.log(`Páginas de capítulos: ${lista.length}`);
