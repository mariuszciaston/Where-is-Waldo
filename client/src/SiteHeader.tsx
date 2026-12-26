import type { ReactNode } from "react";

import { Link, NavLink } from "react-router-dom";

import "./SiteHeader.css";

export function SiteHeader({
  children,
  levelId,
}: {
  children?: ReactNode;
  levelId?: string;
}) {
  return (
    <header data-site-header="">
      <Link aria-label="Back to gallery" data-brand="" to="/">
        <img alt="" src="/images/waldo.png" />
        <span>Where’s Waldo?</span>
      </Link>
      {children}
      <nav aria-label="Main">
        <NavLink to="/">Scenes</NavLink>
        {levelId && (
          <NavLink aria-label="Leaderboards" to={"/scores/" + levelId}>
            <Trophy />
            <span>Leaderboards</span>
          </NavLink>
        )}
      </nav>
    </header>
  );
}

export function Trophy() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v6m-4 1h8" />
    </svg>
  );
}
