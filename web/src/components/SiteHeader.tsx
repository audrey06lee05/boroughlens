/**
 * SiteHeader.tsx
 * Top bar shown on every page: logo, subtitle and main navigation.
 */

import { NavLink } from "react-router-dom";
import "./SiteHeader.css";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="logo">
          <span className="logo-mark" aria-hidden="true" />
          BoroughLens
        </div>
        <span className="site-subtitle">London · 32 boroughs</span>
        <nav className="site-nav">
          <NavLink to="/" end>
            Compare
          </NavLink>
          <NavLink to="/status">Data status</NavLink>
          <a href="#sources">Sources & limitations</a>
        </nav>
      </div>
    </header>
  );
}
