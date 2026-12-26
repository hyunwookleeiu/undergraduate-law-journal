import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap page">
      <h1>This page doesn’t exist</h1>
      <p className="lead">The address may be mistyped, or the piece may have been moved.</p>
      <p><Link className="button" href="/issues">Browse issues</Link></p>
    </div>
  );
}
