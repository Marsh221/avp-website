import { useState, type FormEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import {
  ArrowUpRight, BarChart3, FolderOpen, Images, LayoutDashboard,
  LockKeyhole, LogOut, Package, Palette, ShieldCheck, Sparkles,
} from "lucide-react";
import { loginStudio, logoutStudio } from "@/lib/studio-auth";
import "./studio.css";
import "./studio-private.css";

const nav = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Collections", icon: FolderOpen },
  { label: "Artworks", icon: Images },
  { label: "Products", icon: Package },
  { label: "Payhip kit", icon: Palette },
  { label: "Analytics", icon: BarChart3 },
];

export function StudioPrivate({ configured, authenticated }: { configured: boolean; authenticated: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await loginStudio({ data: { password } });
      if (!result.ok) {
        setError(result.reason === "not_configured" ? "Studio access has not been configured yet." : "That password wasn't correct. Please try again.");
      } else {
        setPassword("");
        await router.invalidate();
      }
    } catch {
      setError("We couldn't sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await logoutStudio();
    await router.invalidate();
  }

  if (!configured) {
    return <main className="avp-studio-gate"><section className="avp-gate-card">
      <div className="avp-gate-mark">avp.</div><div className="avp-gate-eyebrow">PRIVATE OWNER WORKSPACE</div>
      <h1>One last security step.</h1>
      <p>Studio access is not enabled yet. Add two private environment variables in Vercel before opening this workspace.</p>
      <div className="avp-gate-steps"><strong>AVP_STUDIO_PASSWORD</strong><span>Your private login password.</span><strong>AVP_STUDIO_SESSION_SECRET</strong><span>A random secret of at least 32 characters.</span></div>
      <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer" className="avp-gate-link">Open Vercel settings <ArrowUpRight size={16}/></a>
      <a href="/" className="avp-gate-back">Return to public website</a>
    </section></main>;
  }

  if (!authenticated) {
    return <main className="avp-studio-gate"><section className="avp-gate-card">
      <div className="avp-gate-lock"><LockKeyhole size={22}/></div>
      <div className="avp-gate-eyebrow">ART VISIONARY PIXEL · OWNER ACCESS</div>
      <h1>Your creative world,<br/><em>behind the scenes.</em></h1>
      <p>This workspace is private. Enter your Studio password to continue.</p>
      <form className="avp-gate-form" onSubmit={submit}>
        <label htmlFor="avp-studio-password">Studio password</label>
        <input id="avp-studio-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={256}/>
        {error && <p className="avp-gate-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !password}>{busy ? "Checking…" : "Enter Creative Studio"} <ArrowUpRight size={16}/></button>
      </form>
      <a href="/" className="avp-gate-back">Return to public website</a>
    </section></main>;
  }

  return <div className="studio-app avp-private-studio">
    <aside className="studio-sidebar">
      <div className="studio-brand"><img src="/avp-mark.svg" alt="" width="30" height="30"/><span><strong>AVP</strong><em>Creative Studio</em></span></div>
      <nav className="studio-nav" aria-label="Studio sections">
        {nav.map(({label,icon:Icon,active}) => <div key={label} className={active ? "studio-nav-link is-active" : "studio-nav-link avp-studio-muted"}><Icon aria-hidden="true"/>{label}</div>)}
      </nav>
      <div className="studio-sidebar-foot"><span className="studio-pill">Private owner access</span><a href="/" className="studio-quiet-link">View public site <ArrowUpRight/></a></div>
    </aside>
    <main className="studio-main">
      <div className="avp-studio-topline"><span><ShieldCheck size={16}/> PRIVATE WORKSPACE</span><button onClick={signOut}><LogOut size={15}/> Sign out</button></div>
      <header className="studio-header"><div className="studio-eyebrow">ART VISIONARY PIXEL / WORKSPACE</div><h1>Welcome to your studio.</h1><p>Your creative workspace for managing artwork, collections and digital products.</p></header>
      <section className="avp-studio-welcome"><div><span className="avp-studio-kicker"><Sparkles size={14}/> CREATIVE CONTROL CENTRE</span><h2>Your art. Your world.<br/><span>One workspace.</span></h2><p>Organise your collections, prepare products and keep your storefront in sync.</p></div><div className="avp-studio-orbit"><div className="avp-studio-ring"/><div className="avp-studio-core">AVP</div><Sparkles className="avp-studio-spark" size={24}/></div></section>
      <section className="avp-studio-stats"><article><FolderOpen/><strong>—</strong><span>Collections</span></article><article><Images/><strong>—</strong><span>Artworks</span></article><article><Package/><strong>—</strong><span>Digital products</span></article><article><BarChart3/><strong>—</strong><span>Store performance</span></article></section>
      <section className="avp-studio-panels"><article className="studio-panel"><div className="studio-panel-head"><h2>Workspace</h2><span className="avp-studio-tag">READ ONLY FOR NOW</span></div><div className="avp-studio-feature"><Images/><div><strong>Artwork library</strong><p>Browse, organise and prepare your original artwork.</p></div></div><div className="avp-studio-feature"><FolderOpen/><div><strong>Collections</strong><p>Build cohesive worlds and curate your gallery.</p></div></div><div className="avp-studio-feature"><Package/><div><strong>Product publishing</strong><p>Prepare wallpaper packs and digital downloads.</p></div></div></article><article className="studio-panel"><div className="studio-panel-head"><h2>Store connection</h2><span className="avp-studio-online"/></div><div className="avp-studio-payhip">PAYHIP</div><p className="studio-muted">Your digital storefront connection.</p><a href="https://payhip.com/b/JHnek" target="_blank" rel="noreferrer" className="studio-quiet-link">Open AVP store <ArrowUpRight size={15}/></a><div className="avp-studio-rule"/><div className="avp-studio-secure"><ShieldCheck size={17}/> Signed-in owner session</div></article></section>
      <footer className="avp-studio-footer">ART VISIONARY PIXEL <span>PRIVATE CREATIVE STUDIO</span></footer>
    </main>
  </div>;
}
