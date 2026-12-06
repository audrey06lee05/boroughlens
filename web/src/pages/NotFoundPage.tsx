/**
 * NotFoundPage.tsx
 * Shown for any URL that doesn't match a route.
 */

import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p className="section-sub">That page doesn't exist.</p>
      <Link to="/">Back to Compare</Link>
    </>
  );
}
