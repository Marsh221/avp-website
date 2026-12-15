import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight, BarChart3, FolderOpen, Images, LayoutDashboard,
  Package, Palette, Settings2, ShieldCheck, Sparkles, Upload,
} from "lucide-react";
import "@/components/studio/studio.css";
import "./studio-preview.css";

export const Route = createFileRoute("/studio-preview")({
  head: () => ({
    meta: [
      { title: "AVP Creative Studio — Preview" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StudioPreview,
});

const nav = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Collections", icon: FolderOpen },
  { label: "Artworks", icon: Images },
  { label: "Products", icon: Package },
  { label: "Payhip kit", icon: Palette },
  { label: "Analytics", icon: BarChart3 },
  { label: "Settings", icon: Settings2 },
];

function StudioPreview() {
  return (
    <div className="studio-app avp-preview">
      <aside className="studio-sidebar">
        <div className="studio-brand">
          <img src="/avp-mark.svg" alt="" width="30" height="30" />
          <span><strong>AVP</strong><em>Creative Studio</em></span>
        </div>
        <nav className="studio-nav" aria-label="Preview navigation">
          {nav.map(({ label, icon: Icon, active }) => (
            <div key={label} className={active ? "studio-nav-link is-active" : "studio-nav-link avp-preview-disabled"}>
              <Icon aria-hidden="true" />{label}
            </div>
          ))}
        </nav>
        <div className="studio-sidebar-foot">
          <span className="studio-pill">Preview · read only</span>
          <a href="/" className="studio-quiet-link">View public site <ArrowUpRight aria-hidden="true" /></a>
        </div>
      </aside>
      <main className="studio-main">
        <div className="avp-preview-banner">
          <ShieldCheck size={18} />
          <span><strong>Private preview</strong> — explore the dashboard design. Editing and publishing are disabled.</span>
        </div>
        <header className="studio-header">
          <div className="studio-eyebrow">ART VISIONARY PIXEL / WORKSPACE</div>
          <h1>Welcome to your studio.</h1>
          <p>Your creative workspace for managing artwork, collections and digital products.</p>
        </header>
        <section className="avp-preview-welcome">
          <div>
            <span className="avp-preview-kicker"><Sparkles size={14}/> CREATIVE CONTROL CENTRE</span>
            <h2>Your art. Your world.<br/><span>One workspace.</span></h2>
            <p>Organise your collections, prepare products and keep your storefront in sync.</p>
          </div>
          <div className="avp-preview-orbit" aria-hidden="true"><div className="avp-orbit-ring"/><div className="avp-orbit-core">AVP</div><Sparkles className="avp-orbit-spark" size={24}/></div>
        </section>
        <section className="avp-preview-stats" aria-label="Workspace sections">
          <article className="studio-stat"><span className="avp-preview-stat-icon"><FolderOpen/></span><span className="studio-stat-value">—</span><span className="studio-stat-label">Collections</span></article>
          <article className="studio-stat"><span className="avp-preview-stat-icon"><Images/></span><span className="studio-stat-value">—</span><span className="studio-stat-label">Artworks</span></article>
          <article className="studio-stat"><span className="avp-preview-stat-icon"><Package/></span><span className="studio-stat-value">—</span><span className="studio-stat-label">Digital products</span></article>
          <article className="studio-stat"><span className="avp-preview-stat-icon"><BarChart3/></span><span className="studio-stat-value">—</span><span className="studio-stat-label">Store performance</span></article>
        </section>
        <section className="avp-preview-columns">
          <article className="studio-panel">
            <div className="studio-panel-head"><h2>Workspace</h2><span className="avp-preview-tag">COMING ONLINE</span></div>
            <div className="avp-preview-feature"><div className="avp-preview-feature-icon"><Images/></div><div><strong>Artwork library</strong><p>Browse, organise and prepare your original artwork.</p></div></div>
            <div className="avp-preview-feature"><div className="avp-preview-feature-icon"><FolderOpen/></div><div><strong>Collections</strong><p>Build cohesive worlds and curate your gallery.</p></div></div>
            <div className="avp-preview-feature"><div className="avp-preview-feature-icon"><Package/></div><div><strong>Product publishing</strong><p>Prepare wallpaper packs and digital downloads.</p></div></div>
          </article>
          <article className="studio-panel avp-preview-store">
            <div className="studio-panel-head"><h2>Store connection</h2><span className="avp-preview-dot"/></div>
            <div className="avp-preview-payhip">PAYHIP</div>
            <p className="studio-muted">Your digital storefront connection.</p>
            <a href="https://payhip.com/b/JHnek" target="_blank" rel="noreferrer" className="studio-quiet-link">Open AVP store <ArrowUpRight size={15}/></a>
            <div className="avp-preview-divider"/>
            <div className="avp-preview-status"><ShieldCheck size={17}/> Secure preview environment</div>
          </article>
        </section>
        <footer className="avp-preview-footer">ART VISIONARY PIXEL <span>CREATIVE STUDIO PREVIEW</span></footer>
      </main>
    </div>
  );
}
