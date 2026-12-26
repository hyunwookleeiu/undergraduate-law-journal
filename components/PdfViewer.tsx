"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url,
).toString();

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];
const MAX_WIDTH = 820;

export default function PdfViewer({ url, title }: { url: string; title: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [pages, setPages] = useState(0);
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [near, setNear] = useState<Set<number>>(new Set([1, 2]));
  const [ratio, setRatio] = useState(11 / 8.5);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Draw pages as they come close to the screen, and track the one being read.
  useEffect(() => {
    if (!pages || !frame.current) return;
    const slots = [...frame.current.querySelectorAll<HTMLElement>("[data-page]")];
    const pageOf = (e: IntersectionObserverEntry) => Number((e.target as HTMLElement).dataset.page);
    const loader = new IntersectionObserver((list) => {
      const hits = list.filter((e) => e.isIntersecting).map(pageOf);
      if (hits.length) setNear((old) => new Set([...old, ...hits]));
    }, { rootMargin: "1200px 0px" });
    const reader = new IntersectionObserver((list) => {
      const hit = list.find((e) => e.isIntersecting);
      if (hit) setCurrent(pageOf(hit));
    }, { rootMargin: "-45% 0px -50% 0px" });
    slots.forEach((s) => { loader.observe(s); reader.observe(s); });
    return () => { loader.disconnect(); reader.disconnect(); };
  }, [pages, width]);

  const go = (n: number) =>
    frame.current?.querySelector(`[data-page="${n}"]`)?.scrollIntoView({ block: "start" });

  const step = (by: number) => setZoom((z) => ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(z) + by))]);
  const pageWidth = Math.min(width, MAX_WIDTH) * zoom;

  return (
    <div className="reader" role="region" aria-label={`Full text of ${title}`}>
      {pages > 0 && (
        <div className="reader-bar">
          <div className="reader-group">
            <button type="button" onClick={() => go(current - 1)} disabled={current <= 1} aria-label="Previous page">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 12.5 5-5 5 5" /></svg>
            </button>
            <span>Page {current} of {pages}</span>
            <button type="button" onClick={() => go(current + 1)} disabled={current >= pages} aria-label="Next page">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
            </button>
          </div>
          <div className="reader-group">
            <button type="button" onClick={() => step(-1)} disabled={zoom === ZOOMS[0]} aria-label="Zoom out">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg>
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => step(1)} disabled={zoom === ZOOMS[ZOOMS.length - 1]} aria-label="Zoom in">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10" /></svg>
            </button>
          </div>
        </div>
      )}
      <div className="reader-frame" ref={frame}>
        {width > 0 && (
          <Document
            file={url}
            onLoadSuccess={(doc) => setPages(doc.numPages)}
            loading={<p className="reader-note">Opening the article…</p>}
            error={<p className="reader-note">The reader couldn’t open this file. <a href={url}>Open the PDF directly</a>.</p>}
          >
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <div key={n} data-page={n} className="reader-page" style={{ width: pageWidth, minHeight: pageWidth * ratio }}>
                {near.has(n) && (
                  <Page
                    pageNumber={n} width={pageWidth} loading=""
                    onLoadSuccess={n === 1 ? (p) => setRatio(p.originalHeight / p.originalWidth) : undefined}
                  />
                )}
              </div>
            ))}
          </Document>
        )}
      </div>
    </div>
  );
}
