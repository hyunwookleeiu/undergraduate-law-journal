"use client";

export default function SiteError({ reset }: { reset: () => void }) {
  return (
    <div className="wrap page">
      <h1>This page didn’t load</h1>
      <p className="lead">The site couldn’t reach its database. It’s usually back within a few minutes.</p>
      <p><button type="button" className="button" onClick={reset}>Try again</button></p>
    </div>
  );
}
