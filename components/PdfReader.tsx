"use client";

import dynamic from "next/dynamic";

// The PDF engine only runs in the browser.
const Viewer = dynamic(() => import("./PdfViewer"), {
  ssr: false,
  loading: () => <p className="reader-note">Opening the article…</p>,
});

export default function PdfReader(props: { url: string; title: string }) {
  return <Viewer {...props} />;
}
