"use client";

import React, { useState } from "react";
import Link from "next/link";

type ConvertedPage = {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
};

export default function PdfToJpgPage() {
  const [pages, setPages] = useState<ConvertedPage[]>([]);
  const [scale, setScale] = useState<number>(1.5);
  const [quality, setQuality] = useState<number>(0.88);
  const [fileName, setFileName] = useState<string>("");
  const [status, setStatus] = useState<string>("Seleziona un PDF per iniziare.");
  const [busy, setBusy] = useState<boolean>(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPages([]);
    setFileName(file.name.replace(/\.pdf$/i, ""));
    setBusy(true);
    setStatus("Caricamento motore PDF...");

    try {
      const pdfjs = await import("pdfjs-dist");

      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        const version = pdfjs.version || "4.0.0";
        pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;
      }

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const results: ConvertedPage[] = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        setStatus(`Rendering pagina ${pageNum} di ${pdf.numPages}...`);
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          page.cleanup();
          continue;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        results.push({
          pageNumber: pageNum,
          dataUrl,
          width: canvas.width,
          height: canvas.height,
        });

        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }

      setPages(results);
      setStatus(`Completato: ${results.length} pagine pronte in JPG.`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Errore sconosciuto durante la conversione.";
      setStatus(
        `Conversione non riuscita (${message}). Verifica che pdfjs-dist sia installato e il PDF non sia protetto.`
      );
    } finally {
      setBusy(false);
    }
  }

  function downloadPage(p: ConvertedPage) {
    const link = document.createElement("a");
    link.href = p.dataUrl;
    link.download = `${fileName || "documento"}-pag-${p.pageNumber}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        backgroundColor: "#faf8f4",
        color: "#2c2823",
        padding: "20px 16px 48px",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: 820,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#7f5f24" }}>
              MODULO SEPARATO · PROTOTIPO
            </div>
            <h1 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 600 }}>
              PDF → JPG
            </h1>
          </div>
          <Link
            href="/"
            style={{
              textDecoration: "none",
              border: "1px solid #dfd8ca",
              backgroundColor: "#fffdf9",
              color: "#2c2823",
              borderRadius: 999,
              padding: "7px 14px",
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            Torna a Verno
          </Link>
        </div>

        <div
          style={{
            backgroundColor: "#fffdf9",
            border: "1px solid #e6e0d4",
            borderRadius: 16,
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                backgroundColor: "#7f5f24",
                color: "#fffdf9",
                borderRadius: 999,
                padding: "9px 16px",
                fontSize: 13,
                fontWeight: 600,
                cursor: busy ? "not-allowed" : "pointer",
                opacity: busy ? 0.6 : 1,
              }}
            >
              Scegli PDF
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={busy}
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
            </label>

            <label style={{ fontSize: 12, color: "#665f56" }}>
              Scala:{" "}
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                disabled={busy}
                style={{
                  marginLeft: 4,
                  padding: "4px 8px",
                  borderRadius: 8,
                  border: "1px solid #dfd8ca",
                }}
              >
                <option value={1}>1.0x (leggero)</option>
                <option value={1.5}>1.5x (consigliato)</option>
                <option value={2}>2.0x (nitido)</option>
              </select>
            </label>

            <label style={{ fontSize: 12, color: "#665f56" }}>
              Qualità JPG:{" "}
              <select
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                disabled={busy}
                style={{
                  marginLeft: 4,
                  padding: "4px 8px",
                  borderRadius: 8,
                  border: "1px solid #dfd8ca",
                }}
              >
                <option value={0.75}>0.75</option>
                <option value={0.88}>0.88</option>
                <option value={0.95}>0.95</option>
              </select>
            </label>
          </div>

          <div style={{ fontSize: 12, color: "#7a7267" }}>{status}</div>
        </div>

        {pages.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: 12,
            }}
          >
            {pages.map((p) => (
              <div
                key={p.pageNumber}
                style={{
                  backgroundColor: "#fffdf9",
                  border: "1px solid #e6e0d4",
                  borderRadius: 14,
                  padding: 10,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <img
                  src={p.dataUrl}
                  alt={`Pagina ${p.pageNumber}`}
                  style={{
                    width: "100%",
                    borderRadius: 8,
                    border: "1px solid #ece6da",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12,
                  }}
                >
                  <span>
                    Pag. {p.pageNumber} ({p.width}×{p.height})
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadPage(p)}
                    style={{
                      border: "1px solid #7f5f24",
                      backgroundColor: "#f3efe6",
                      color: "#7f5f24",
                      borderRadius: 999,
                      padding: "4px 10px",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Scarica JPG
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
