"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Not in TypeScript's DOM types yet.
type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

export default function ScanBox({ error, lastCode }: { error: string; lastCode: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [canCamera, setCanCamera] = useState(false);
  const [camera, setCamera] = useState(false);
  const [camError, setCamError] = useState("");

  useEffect(() => { input.current?.focus(); input.current?.select(); }, [error]);
  useEffect(() => { setCanCamera("BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia); }, []);

  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const Ctor = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
    const detector = new Ctor({ formats: ["code_128", "qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const found = await detector.detect(video.current).catch(() => []);
          if (found[0]?.rawValue) { stop = true; router.push(`/orders/scan?code=${encodeURIComponent(found[0].rawValue)}`); break; }
          await new Promise((r) => setTimeout(r, 200));
        }
      } catch {
        setCamError("Couldn't open the camera. Allow camera access, or use a scanner / type the code.");
        setCamera(false);
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera, router]);

  return (
    <div className="card max-w-xl space-y-4">
      <form action="/orders/scan" className="flex gap-2">
        <input ref={input} name="code" defaultValue={lastCode} autoComplete="off" autoFocus inputMode="text"
          placeholder="Scan now, or type e.g. FF-00012" className="input text-lg" aria-label="Order code" />
        <button className="btn-primary">Open</button>
      </form>
      <p className="text-sm text-slate-500">With a USB or Bluetooth barcode scanner, just keep this page open and scan: the order opens by itself.</p>
      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {canCamera && (
        camera ? (
          <div className="space-y-2">
            <video ref={video} muted playsInline className="aspect-video w-full rounded-lg bg-black object-cover" />
            <button type="button" onClick={() => setCamera(false)} className="btn-secondary w-full">Stop camera</button>
          </div>
        ) : (
          <button type="button" onClick={() => { setCamError(""); setCamera(true); }} className="btn-secondary w-full">📷 Scan with camera</button>
        )
      )}
      {camError && <p className="text-sm text-amber-700">{camError}</p>}
    </div>
  );
}
