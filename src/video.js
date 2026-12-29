export function leerVideo(url = "") {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (yt) return { tipo: "youtube", id: yt[1], embed: `https://www.youtube.com/embed/${yt[1]}`, miniatura: `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg` };
  const ia = url.match(/archive\.org\/(?:details|embed|download)\/([^/?#]+)(?:\/([^?#]+))?/);
  if (ia) return { tipo: "archive", id: ia[1], archivo: ia[2] && decodeURIComponent(ia[2].replace(/\+/g, " ")), embed: `https://archive.org/embed/${ia[1]}${ia[2] ? "/" + ia[2] : ""}`, miniatura: `https://archive.org/services/img/${ia[1]}` };
  return null;
}

const reloj = (s) => {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), dos = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
};

export function apiYouTube() {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise((ok, error) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = error;
    document.head.appendChild(s);
  });
}

async function segundosYouTube(id) {
  await apiYouTube();
  const caja = document.createElement("div");
  const hueco = document.createElement("div");
  caja.style.cssText = "position:fixed;left:-9999px";
  caja.appendChild(hueco);
  document.body.appendChild(caja);
  let player, reloj_;
  try {
    return await new Promise((ok, error) => {
      reloj_ = setTimeout(error, 10000);
      player = new window.YT.Player(hueco, {
        videoId: id,
        events: {
          onError: error,
          onReady: () => {
            const revisar = () => (player.getDuration() ? ok(player.getDuration()) : setTimeout(revisar, 300));
            revisar();
          },
        },
      });
    });
  } finally {
    clearTimeout(reloj_);
    player?.destroy();
    caja.remove();
  }
}

export async function duracion(video) {
  if (video.tipo === "youtube") return reloj(await segundosYouTube(video.id));
  const datos = await (await fetch(`https://archive.org/metadata/${video.id}`)).json();
  const archivo = datos.files.find((f) => f.length && (video.archivo ? f.name === video.archivo : /\.(mp4|mkv|avi|ogv|webm|mov)$/i.test(f.name)));
  const largo = String(archivo.length);
  return reloj(largo.includes(":") ? largo.split(":").reduce((t, n) => t * 60 + Number(n), 0) : Number(largo));
}

export async function mp4Archive(video) {
  const datos = await (await fetch(`https://archive.org/metadata/${video.id}`)).json();
  const mp4 = datos.files.filter((f) => /\.mp4$/i.test(f.name));
  const archivo = mp4.find((f) => f.name === video.archivo) || mp4[0];
  return `https://archive.org/download/${video.id}/${archivo.name.split("/").map(encodeURIComponent).join("/")}`;
}
