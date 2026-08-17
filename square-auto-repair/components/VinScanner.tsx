"use client";

import { useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";

// VIN window/door-jamb stickers are almost always Code 39 (older) or Code 128.
const RELEVANT_FORMATS = ["CODE_39", "CODE_128"] as const;

interface Props {
  onDetected: (vin: string) => void;
  onClose: () => void;
}

export default function VinScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const { BarcodeFormat, DecodeHintType } = await import("@zxing/library");

        const hints = new Map();
        hints.set(
          DecodeHintType.POSSIBLE_FORMATS,
          RELEVANT_FORMATS.map((f) => BarcodeFormat[f])
        );
        const reader = new BrowserMultiFormatReader(hints);

        if (!videoRef.current || cancelled) return;

        const controls = await reader.decodeFromVideoDevice(
          undefined, // let the browser pick (prefers back camera on mobile)
          videoRef.current,
          (result) => {
            if (result && !cancelled) {
              onDetected(result.getText());
            }
          }
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
        setStatus("scanning");
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Couldn't access the camera. Check camera permissions for this site."
        );
      }
    }

    start();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
    };
  }, [onDetected]);

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <strong style={{ fontSize: 14 }}>Point at the VIN barcode</strong>
        <button type="button" className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
      <video ref={videoRef} muted playsInline />
      {status === "starting" && <p className="muted">Starting camera…</p>}
      {status === "error" && <p className="error">{errorMsg}</p>}
      <p className="muted" style={{ marginTop: 8 }}>
        Usually on the driver-side door jamb sticker or lower windshield corner. No camera access? Type the VIN
        instead.
      </p>
    </div>
  );
}
