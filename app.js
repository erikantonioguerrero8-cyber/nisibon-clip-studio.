const videoInput = document.querySelector("#videoInput");
const dropzone = document.querySelector("#dropzone");
const uploadPanel = document.querySelector("#uploadPanel");
const editorPanel = document.querySelector("#editorPanel");
const video = document.querySelector("#videoPreview");
const startSlider = document.querySelector("#startSlider");
const endSlider = document.querySelector("#endSlider");
const startTime = document.querySelector("#startTime");
const endTime = document.querySelector("#endTime");
const timelineSelection = document.querySelector("#timelineSelection");
const previewButton = document.querySelector("#previewButton");
const exportButton = document.querySelector("#exportButton");
const exportStatus = document.querySelector("#exportStatus");
const downloadLink = document.querySelector("#downloadLink");
const fileInputLabel = document.querySelector("#uploadTitle");

let videoUrl = "";
let downloadUrl = "";
let selectedFile = null;
let duration = 0;
let minimumRange = 0.25;
let previewingSelection = false;
let activeRecorder;

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remainder = safe % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).slice(hours ? 0 : 1).join(":");
}

function parseTime(value) {
  const parts = value.trim().split(":").map(Number);
  if (!parts.length || parts.some((part) => !Number.isFinite(part) || part < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function getStart() {
  return Number(startSlider.value);
}

function getEnd() {
  return Number(endSlider.value);
}

function showStatus(message, isError = false) {
  exportStatus.textContent = message;
  exportStatus.classList.toggle("visible", Boolean(message));
  exportStatus.classList.toggle("error", isError);
}

function updateRangeDisplay() {
  const start = getStart();
  const end = getEnd();
  const startPercent = duration ? (start / duration) * 100 : 0;
  const endPercent = duration ? (end / duration) * 100 : 100;
  timelineSelection.style.left = `${startPercent}%`;
  timelineSelection.style.width = `${endPercent - startPercent}%`;
  startTime.value = formatTime(start);
  endTime.value = formatTime(end);
  document.querySelector("#selectedDuration").textContent = formatTime(end - start);
  document.querySelector("#exportDuration").textContent = formatTime(end - start);
}

function setStart(value) {
  const latest = Math.max(0, Math.min(Number(value), getEnd() - minimumRange));
  startSlider.value = String(latest);
  startTime.value = formatTime(latest);
  updateRangeDisplay();
}

function setEnd(value) {
  const earliest = getStart() + minimumRange;
  const latest = Math.min(duration, Math.max(Number(value), earliest));
  endSlider.value = String(latest);
  endTime.value = formatTime(latest);
  updateRangeDisplay();
}

function setVideoFile(file) {
  if (!file) return;
  if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|m4v|ogg)$/i.test(file.name)) {
    showStatus("Ese archivo no parece ser un video. Elige un archivo MP4, MOV o WebM.", true);
    return;
  }
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  selectedFile = file;
  downloadUrl = "";
  videoUrl = URL.createObjectURL(file);
  video.src = videoUrl;
  video.load();
  fileInputLabel.textContent = "Cargando video…";
  showStatus("");
  downloadLink.hidden = true;
}

videoInput.addEventListener("change", () => setVideoFile(videoInput.files?.[0]));
document.querySelector("#newProjectButton").addEventListener("click", () => videoInput.click());
document.querySelector("#changeVideoButton").addEventListener("click", () => videoInput.click());

for (const eventName of ["dragenter", "dragover"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("drag-over");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("drag-over");
  });
}
dropzone.addEventListener("drop", (event) => setVideoFile(event.dataTransfer?.files?.[0]));

video.addEventListener("loadedmetadata", () => {
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    showStatus("No se pudo leer la duración de este video. Prueba con otro archivo.", true);
    return;
  }
  duration = video.duration;
  minimumRange = Math.min(0.25, duration);
  startSlider.max = String(duration);
  startSlider.step = String(Math.max(duration / 10000, 0.01));
  startSlider.value = "0";
  endSlider.max = String(duration);
  endSlider.step = startSlider.step;
  endSlider.value = String(duration);
  endSlider.min = String(minimumRange);
  startSlider.min = "0";
  updateRangeDisplay();
  document.querySelector("#videoDuration").textContent = formatTime(duration);
  document.querySelector("#videoFileSize").textContent = `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`;
  document.querySelector("#videoResolution").textContent = `${video.videoWidth} × ${video.videoHeight}`;
  document.querySelector("#videoName").textContent = selectedFile.name;
  const rawName = selectedFile.name.replace(/\.[^.]+$/, "");
  document.querySelector("#clipName").value = rawName.slice(0, 60);
  uploadPanel.hidden = true;
  editorPanel.hidden = false;
});

video.addEventListener("error", () => {
  fileInputLabel.textContent = "Suelta tu video aquí";
  showStatus("No se pudo abrir este video. Prueba con MP4, MOV o WebM.", true);
});

startSlider.addEventListener("input", () => {
  setStart(Number(startSlider.value));
  video.currentTime = getStart();
});
endSlider.addEventListener("input", () => {
  setEnd(Number(endSlider.value));
  video.currentTime = getEnd();
});

function updateFromTimeInput(input, isStart) {
  const parsed = parseTime(input.value);
  if (parsed === null) {
    input.value = formatTime(isStart ? getStart() : getEnd());
    return;
  }
  if (isStart) {
    setStart(Math.min(parsed, duration - minimumRange));
    video.currentTime = getStart();
  } else {
    setEnd(parsed);
    video.currentTime = getEnd();
  }
}
startTime.addEventListener("change", () => updateFromTimeInput(startTime, true));
endTime.addEventListener("change", () => updateFromTimeInput(endTime, false));

previewButton.addEventListener("click", async () => {
  if (previewingSelection) {
    video.pause();
    return;
  }
  if (video.currentTime < getStart() || video.currentTime >= getEnd()) video.currentTime = getStart();
  previewingSelection = true;
  previewButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pausar';
  try {
    await video.play();
  } catch {
    previewingSelection = false;
    previewButton.innerHTML = '<span aria-hidden="true">▶</span> Previsualizar';
    showStatus("No se pudo reproducir el video en este navegador.", true);
  }
});

video.addEventListener("timeupdate", () => {
  if (previewingSelection && video.currentTime >= getEnd()) video.pause();
});
video.addEventListener("pause", () => {
  if (!previewingSelection) return;
  previewingSelection = false;
  previewButton.innerHTML = '<span aria-hidden="true">▶</span> Previsualizar';
  if (video.currentTime >= getEnd()) video.currentTime = getStart();
});
video.addEventListener("ended", () => {
  previewingSelection = false;
  previewButton.innerHTML = '<span aria-hidden="true">▶</span> Previsualizar';
});

function seekTo(time) {
  if (Math.abs(video.currentTime - time) < 0.02) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("No se pudo posicionar el video para exportar."));
    }, 10000);
    function cleanup() {
      window.clearTimeout(timeout);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    }
    function onSeeked() { cleanup(); resolve(); }
    function onError() { cleanup(); reject(new Error("Ocurrió un error al leer el video.")); }
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.currentTime = time;
  });
}

exportButton.addEventListener("click", async () => {
  const captureStream = video.captureStream || video.mozCaptureStream;
  if (!window.MediaRecorder || !captureStream) {
    showStatus("Tu navegador no permite exportar video WebM. Prueba con una versión reciente de Chrome, Edge o Firefox.", true);
    return;
  }

  exportButton.disabled = true;
  downloadLink.hidden = true;
  showStatus("Preparando tu clip…");
  let stream;
  try {
    video.pause();
    previewingSelection = false;
    previewButton.innerHTML = '<span aria-hidden="true">▶</span> Previsualizar';
    await seekTo(getStart());
    stream = captureStream.call(video);
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    activeRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    activeRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    const recorderStopped = new Promise((resolve, reject) => {
      activeRecorder.addEventListener("stop", resolve, { once: true });
      activeRecorder.addEventListener("error", () => reject(new Error("El navegador no pudo procesar el video.")), { once: true });
    });
    activeRecorder.start(200);
    await video.play();
    showStatus("Exportando tu clip… No cierres esta pestaña.");
    const stopWhenReady = window.setInterval(() => {
      if (video.currentTime >= getEnd() || video.paused || video.ended) {
        window.clearInterval(stopWhenReady);
        if (activeRecorder?.state === "recording") activeRecorder.stop();
      }
    }, 40);
    await recorderStopped;
    window.clearInterval(stopWhenReady);
    video.pause();
    if (!chunks.length) throw new Error("No se generó ningún dato de video. Prueba con otro archivo.");
    const blob = new Blob(chunks, { type: activeRecorder.mimeType || "video/webm" });
    downloadUrl = URL.createObjectURL(blob);
    const safeName = (document.querySelector("#clipName").value.trim() || "mi-clip")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, "-");
    downloadLink.href = downloadUrl;
    downloadLink.download = `${safeName}.webm`;
    downloadLink.hidden = false;
    showStatus("¡Tu clip está listo para descargar!");
    downloadLink.click();
  } catch (error) {
    if (activeRecorder?.state === "recording") activeRecorder.stop();
    showStatus(error instanceof Error ? error.message : "No se pudo exportar el video.", true);
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    activeRecorder = null;
    exportButton.disabled = false;
  }
});
