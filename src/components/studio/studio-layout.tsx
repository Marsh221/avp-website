import { Link, Outlet } from "@tanstack/react-router";
import {
  Images,
  LayoutDashboard,
  Library,
  Package,
  Palette,
  Settings2,
  ArrowUpRight,
} from "lucide-react";
import { Toaster } from "sonner";
import "./studio.css";

const nav = [
  { to: "/studio", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/studio/collections", label: "Collections", icon: Library, exact: false },
  { to: "/studio/artworks", label: "Artworks", icon: Images, exact: false },
  { to: "/studio/products", label: "Products", icon: Package, exact: false },
  { to: "/studio/brand", label: "Payhip kit", icon: Palette, exact: false },
  { to: "/studio/settings", label: "Settings", icon: Settings2, exact: false },
] as const;

export function StudioLayout() {
  return (
    <div className="studio-app">
      <aside className="studio-sidebar" aria-label="Studio">
        <Link to="/studio" className="studio-brand">
          <img src={`${import.meta.env.BASE_URL}avp-mark.svg`} alt="" width="28" height="28" />
          <span>
            <strong>AVP</strong>
            <em>Creative Studio</em>
          </span>
        </Link>
        <nav className="studio-nav">
          {nav.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="studio-nav-link"
              activeProps={{ className: "studio-nav-link is-active", "aria-current": "page" }}
            >
              <Icon aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="studio-sidebar-foot">
          <span className="studio-pill">Local editing · dev only</span>
          <Link to="/" className="studio-quiet-link">
            View public site <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </aside>
      <main className="studio-main">
        <Outlet />
      </main>
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </div>
  );
}

export function StudioHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="studio-header">
      <div className="studio-eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`studio-status studio-status-${status}`}>{status}</span>;
}
