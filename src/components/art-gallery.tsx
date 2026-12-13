import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { collections } from "@/lib/art-content";
export function CollectionGrid({ selected = "all" }: { selected?: string }) {
  return (
    <div className="collections-grid">
      {collections
        .filter((c) => selected === "all" || c.slug === selected)
        .map((c) => (
          <Link to="/collections/$slug" params={{ slug: c.slug }} className="art-card" key={c.slug}>
            <div className="art-frame">
              <img src={c.image} alt={c.title} loading="lazy" width="576" height="1024" />
            </div>
            <div className="art-info">
              <h3>{c.name}</h3>
              <span className="art-meta">
                {String(c.artworks.length).padStart(2, "0")} WORKS <ArrowUpRight className="inline size-3 ml-2" />
              </span>
            </div>
          </Link>
        ))}
    </div>
  );
}
export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="reveal">
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="page-title">{title}</h1>
      {children && <div className="body-copy page-intro">{children}</div>}
    </div>
  );
}
