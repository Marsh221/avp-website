import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import productsData from "@/content/products.json";
import { decodePng } from "@/lib/brand/brand-api";
import {
  aboutText,
  allowedAssetFiles,
  brandAssets,
  homepageSections,
  productCoverFile,
  shopCategories,
  shortDescription,
  storeBuilderSteps,
} from "@/lib/brand/payhip-kit";
import { loadContent } from "@/lib/content/repository";
import { productsSchema } from "@/lib/products/schema";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});
vi.mock("@/lib/products/products-api", async () => {
  const { loadContent: load } = await import("@/lib/content/repository");
  const { productsSchema: schema } = await import("@/lib/products/schema");
  const data = (await import("@/content/products.json")).default;
  return {
    fetchProducts: async () => ({
      products: schema.parse(data),
      revision: "0000000000000001",
      content: load(),
      images: [],
      files: {},
      packages: {},
    }),
  };
});
vi.mock("@/lib/brand/brand-api", async (orig) => ({
  ...(await orig<typeof import("@/lib/brand/brand-api")>()),
  saveBrandAssetFn: vi.fn(),
}));
vi.setConfig({ testTimeout: 30_000 });
// jsdom has no canvas; the page must still render its controls and report it gracefully.
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

const products = productsSchema.parse(productsData);

describe("Payhip kit content", () => {
  it("uses the approved prices and keeps products ready to publish", () => {
    const price = Object.fromEntries(products.map((p) => [p.id, p.price]));
    for (const p of products.filter((p) => p.type === "phone-wallpaper"))
      expect(price[p.id]).toBe(4);
    expect(price["fantasy-realms-art-pack"]).toBe(12);
    expect(price["avp-2-complete-phone-wallpaper-bundle"]).toBe(19);
    expect(products.every((p) => p.status === "review")).toBe(true);
  });

  it("organises every real product into the requested categories plus Desktop Wallpapers", () => {
    expect(shopCategories.map((c) => c.name)).toEqual([
      "Phone Wallpapers",
      "Desktop Wallpapers",
      "Fantasy Art Packs",
      "Premium Collections",
      "Digital Bundles",
      "Printable Posters",
    ]);
    const ids = new Set(products.map((p) => p.id));
    const placed = new Set(shopCategories.flatMap((c) => c.productIds));
    for (const id of placed) expect(ids, id).toContain(id);
    for (const id of ids) expect(placed, id).toContain(id);
  });

  it("replaces About Me with the AVP studio story and no personal photo", () => {
    expect(aboutText).toMatch(/^Art Visionary Pixel is an independent digital art studio/);
    // "About Me" may appear only in instructions to remove it, never as shown content.
    for (const s of homepageSections)
      expect(`${s.heading ?? ""} ${s.body ?? ""}`).not.toContain("About Me");
    const all = JSON.stringify({ homepageSections, storeBuilderSteps, aboutText });
    expect(all).toContain("Remove the default About Me section and its photo");
    const about = homepageSections.find((s) => s.heading === "About Art Visionary Pixel");
    expect(about?.image).toBe("avp-about.png");
  });

  it("keeps the short description short and the homepage complete", () => {
    expect(shortDescription.length).toBeLessThanOrEqual(160);
    const kinds = homepageSections.map((s) => s.section.toLowerCase()).join(" | ");
    for (const k of ["hero", "featured products", "collection", "image with text", "footer"]) {
      expect(kinds).toContain(k);
    }
    expect(homepageSections.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("never claims Payhip was changed or relies on unofficial automation", () => {
    const all = JSON.stringify({ homepageSections, storeBuilderSteps });
    expect(all).not.toMatch(/password|api key|cotlet|automat/i);
  });
});

describe("saving kit images", () => {
  it("allows only known kit file names", () => {
    const allowed = allowedAssetFiles(products.map((p) => p.id));
    expect(allowed).toContain("avp-profile.png");
    expect(allowed).toContain(productCoverFile("fantasy-realms-art-pack"));
    expect(allowed.size).toBe(brandAssets.length + products.length);
    for (const bad of ["../x.png", "index.html", "avp-profile.svg", "product-unknown.png"]) {
      expect(allowed.has(bad), bad).toBe(false);
    }
  });

  it("accepts only real PNG data", () => {
    const png = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0));
    expect(decodePng(png)).toHaveLength(10);
    expect(() => decodePng(btoa("<svg></svg>"))).toThrow(/not a PNG/);
    expect(() => decodePng("not base64!!")).toThrow(/base64/);
  });

  it("is dev-only and local-only", () => {
    const src = readFileSync("src/lib/brand/brand-api.ts", "utf8");
    expect(src).toContain('await import("@/lib/content/studio-guard.server")');
    expect(src).toContain("await localStore()");
    expect(src).not.toMatch(/^import .*node:fs/m);
  });

  it("ships a vector profile master built from the real AVP mark", () => {
    const svg = readFileSync("brand-assets/payhip/avp-profile.svg", "utf8");
    expect(svg).toContain('viewBox="0 0 1200 1200"');
    expect(svg).toContain("M32 8 54 52H44L32 28 20 52H10L32 8Z");
    expect(readFileSync("public/avp-mark.svg", "utf8")).toContain(
      "M32 8 54 52H44L32 28 20 52H10L32 8Z",
    );
  });
});

describe("Payhip kit page", () => {
  it("lists every brand image and product cover with save controls and Store Builder steps", async () => {
    const router = createRouter({
      routeTree,
      basepath: base,
      history: createMemoryHistory({ initialEntries: [`${base}studio/brand`] }),
      context: { queryClient: new QueryClient() },
    });
    await router.load();
    const page = render(<RouterProvider router={router} />);
    try {
      await screen.findByRole("heading", { level: 1, name: "Payhip kit" });
      const brand = await screen.findByRole("region", { name: "Brand images" });
      for (const a of brandAssets)
        expect(brand).toHaveTextContent(`${a.file} · ${a.width} × ${a.height}`);
      const covers = screen.getByRole("region", { name: "Product covers" });
      expect(within(covers).getAllByRole("figure")).toHaveLength(products.length);
      expect(screen.getByRole("region", { name: "Store copy" })).toHaveTextContent(
        "About Art Visionary Pixel",
      );
      expect(screen.getByRole("region", { name: "Payhip Store Builder steps" })).toHaveTextContent(
        "Remove the default About Me section",
      );
      expect(screen.getByRole("button", { name: /Save all images to project/ })).toBeEnabled();
    } finally {
      page.unmount();
    }
  });
});

const content = loadContent();
it("product covers draw from real artworks only", () => {
  for (const p of products) {
    for (const id of p.artworkIds) expect(content.artworks.some((a) => a.id === id)).toBe(true);
  }
});
