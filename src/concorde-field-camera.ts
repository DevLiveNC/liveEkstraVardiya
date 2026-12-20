import jsQR from "jsqr";

export async function openConcordeCamera(
  video: HTMLVideoElement,
  onRead: (data: string) => void,
) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error("Kamera desteklenmiyor.");
  const media = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });
  let active = true,
    handle = 0;
  const stop = () => {
    active = false;
    cancelAnimationFrame(handle);
    media.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw Error("QR görüntü alanı açılamadı.");
    video.srcObject = media;
    await video.play();
    let last = 0;
    const frame = (now: number) => {
      if (!active) return;
      if (now - last > 125 && video.videoWidth && video.readyState >= 2) {
        last = now;
        const w = Math.min(video.videoWidth, 720),
          h = Math.round((w * video.videoHeight) / video.videoWidth);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(video, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(frame.data, w, h, {
          inversionAttempts: "dontInvert",
        });
        if (decoded?.data.startsWith("BAFRA-")) {
          stop();
          onRead(decoded.data);
          return;
        }
      }
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}
