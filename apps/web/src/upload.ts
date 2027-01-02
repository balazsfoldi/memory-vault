export async function upload(
  path: string,
  file: File,
  csrf: string,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    const response = await new Promise<Response>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", path);
      xhr.timeout = 300000;
      xhr.setRequestHeader("x-csrf-token", csrf);
      xhr.setRequestHeader("content-type", file.type);
      const abort = () => xhr.abort();
      signal.addEventListener("abort", abort, { once: true });
      xhr.onloadend = () => signal.removeEventListener("abort", abort);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          progress(Math.round((100 * e.loaded) / e.total));
      };
      xhr.onabort = () => reject(Error("Feltöltés megszakítva."));
      xhr.onload = () =>
        resolve(new Response(xhr.responseText, { status: xhr.status }));
      xhr.onerror = xhr.ontimeout = () =>
        resolve(new Response(null, { status: 503 }));
      xhr.send(file);
    });
    if (![429, 502, 503, 504].includes(response.status) || attempt >= 2)
      return response;
    await new Promise((r) =>
      setTimeout(r, (response.status === 429 ? 3000 : 1000) * 2 ** attempt),
    );
  }
}
export async function poster(file: File, id: string, csrf: string) {
  if (!file.type.startsWith("video/")) return;
  const video = document.createElement("video"),
    url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("timeout")), 6000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(Error("codec"));
      };
      video.src = url;
    });
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      600 / Math.max(video.videoWidth, video.videoHeight),
    );
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas
      .getContext("2d")!
      .drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (image)
      await fetch("/api/v1/media/" + id + "/poster", {
        method: "POST",
        headers: { "x-csrf-token": csrf, "content-type": "image/jpeg" },
        body: image,
        signal: AbortSignal.timeout(10000),
      });
  } catch {
    /* Unsupported codecs keep the server-generated play icon. */
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
