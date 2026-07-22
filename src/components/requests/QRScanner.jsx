import { useEffect, useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import jsQR from "jsqr";

// Two-path QR scanner:
//  - Native BarcodeDetector when available (Android Chrome, desktop) — fast, low CPU.
//  - jsqr canvas-decode fallback for browsers without BarcodeDetector (iOS Safari + all iOS browsers).
export default function QRScanner({ onScan }) {
  const videoRef = useRef(null);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    let stream, raf, detector, canvas, ctx;
    const hasNative = typeof window !== "undefined" && "BarcodeDetector" in window;

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };

    (async () => {
      try {
        if (hasNative) {
          detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const video = videoRef.current;
        if (!video) return stop();
        video.srcObject = stream;
        await video.play();
        setActive(true);

        if (hasNative) {
          const tick = async () => {
            try {
              const codes = await detector.detect(video);
              if (codes && codes.length > 0) {
                stop();
                onScan(codes[0].rawValue);
                return;
              }
            } catch (_) {}
            raf = requestAnimationFrame(tick);
          };
          tick();
        } else {
          canvas = document.createElement("canvas");
          ctx = canvas.getContext("2d", { willReadFrequently: true });
          const tick = () => {
            if (video.videoWidth && video.videoHeight) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const result = jsQR(imageData.data, imageData.width, imageData.height);
              if (result && result.data) {
                stop();
                onScan(result.data);
                return;
              }
            }
            raf = requestAnimationFrame(tick);
          };
          tick();
        }
      } catch (e) {
        setError("Couldn't open the camera. Check permissions, or use Manual entry.");
      }
    })();

    return stop;
  }, [onScan]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-black/90 aspect-square">
      <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-52 h-52 rounded-2xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex flex-col items-center justify-start pt-3">
          <ScanLine className="w-12 h-12 text-primary animate-pulse" />
        </div>
      </div>
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <p className="text-xs text-white/90 leading-relaxed">{error}</p>
        </div>
      )}
      {!active && !error && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-white/40 border-t-white rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}