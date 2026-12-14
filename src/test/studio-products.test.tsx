import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import productsData from "@/content/products.json";
import { loadContent } from "@/lib/content/repository";
import type { ProductInput } from "@/lib/products/mutations";
import { productsSchema, type Product } from "@/lib/products/schema";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});

const server = vi.hoisted(() => ({
  products: [] as Product[],
  revision: 1,
  calls: [] as string[],
}));

vi.mock("@/lib/products/products-api", async () => {
  const m = await import("@/lib/products/mutations");
  const { loadContent: load } = await import("@/lib/content/repository");
  const content = load();
  const rev = () => String(server.revision).padStart(16, "0");
  const run =
    <I extends { revision: string }>(
      name: string,
      fn: (p: Product[], i: I) => { products: Product[] },
    ) =>
    async ({ data }: { data: I }) => {
      server.calls.push(name);
      if (data.revision !== rev()) return { ok: false, message: "stale", fieldErrors: {} };
      try {
        const result = fn(server.products, data);
        server.products = result.products;
        server.revision++;
        return { ok: true, message: `${name} ok`, ...result, revision: rev() };
      } catch (e) {
        const err = e as { message: string; fieldErrors?: Record<string, string> };
        return { ok: false, message: err.message, fieldErrors: err.fieldErrors ?? {} };
      }
    };
  return {
    fetchProducts: async () => ({
      products: server.products,
      revision: rev(),
      content,
      images: content.artworks.map((a) => a.image),
      files: Object.fromEntries(
        [...new Set(server.products.flatMap((p) => p.files))].map((f) => [
          f,
          {
            path: f,
            name: f.split("/").at(-1)!,
            format: "WEBP",
            size: 1_500_000,
            exists: true,
            private: false,
          },
        ]),
      ),
      packages: {},
    }),
    saveProductFn: run("save", (p, i: { revision: string; product: ProductInput }) =>
      m.saveProduct(p, content, i.product),
    ),
    deleteProductFn: run("delete", (p, i: { revision: string; id: string }) =>
      m.deleteProduct(p, content, i.id),
    ),
    markListedFn: run(
      "markListed",
      (p, i: { revision: string; id: string; url: string; productKey?: string }) =>
        m.markListed(p, content, i),
    ),
    markUnlistedFn: run("markUnlisted", (p, i: { revision: string; id: string }) =>
      m.markUnlisted(p, content, i.id),
    ),
    listProductFilesFn: async ({ data }: { data: { id: string } }) => ({
      ok: true,
      folder: `studio-files/products/${data.id}/`,
      files: [],
    }),
    buildPackageFn: async () => {
      server.calls.push("build");
      return {
        ok: true,
        message: "Built",
        package: { path: "x.zip", size: 1, count: 1, builtAt: "" },
      };
    },
  };
});

vi.setConfig({ testTimeout: 30_000 });
const clipboard = vi.fn(async (_text: string) => {});
Object.defineProperty(navigator, "clipboard", {
  value: { writeText: clipboard },
  configurable: true,
});

beforeEach(() => {
  server.products = productsSchema.parse(structuredClone(productsData));
  server.revision = 1;
  server.calls = [];
  clipboard.mockClear();
});

async function renderProducts() {
  const router = createRouter({
    routeTree,
    basepath: base,
    history: createMemoryHistory({ initialEntries: [`${base}studio/products`] }),
    context: { queryClient: new QueryClient() },
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const content = loadContent();

describe("studio products", () => {
  it("lists products with files, sizes and a listing checklist, and copies listing text", async () => {
    const page = await renderProducts();
    try {
      const list = await screen.findByRole("list", { name: "Products" });
      expect(within(list).getAllByRole("button")).toHaveLength(server.products.length);
      const detail = screen.getByRole("complementary", { name: "Product details" });
      expect(
        within(detail).getByRole("heading", { name: server.products[0]!.title }),
      ).toBeInTheDocument();
      const table = within(detail).getByRole("table");
      expect(within(table).getAllByRole("row")).toHaveLength(5);
      expect(within(table).getAllByText("1.4 MB")).toHaveLength(4);
      expect(within(detail).getByRole("region", { name: "Payhip listing" })).toHaveTextContent(
        "Ready to list",
      );

      fireEvent.click(within(detail).getByRole("button", { name: "Copy all" }));
      await waitFor(() => expect(clipboard).toHaveBeenCalledTimes(1));
      expect(clipboard.mock.calls[0]![0]).toContain("Title: Dark Fantasy — Phone Wallpaper Pack");
      expect(clipboard.mock.calls[0]![0]).toContain("Price: 4.00");

      fireEvent.click(within(detail).getByRole("button", { name: /Build ZIP package/ }));
      await waitFor(() => expect(server.calls).toContain("build"));
    } finally {
      page.unmount();
    }
  });

  it("creates a bundle from whole collections with a live preview", async () => {
    const page = await renderProducts();
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add product/ }));
      const form = screen.getByRole("form", { name: "Add product" });
      type(within(form).getByLabelText("Title"), "Cyber & Surreal Wallpaper Bundle");
      type(within(form).getByLabelText("Product type"), "wallpaper-bundle");
      type(within(form).getByLabelText("Price"), "9.50");
      type(within(form).getByLabelText("Category"), "Bundles");
      type(within(form).getByLabelText("Description"), "Eight wallpapers.");
      const groups = within(form).getAllByRole("button", { name: "Select whole collection" });
      fireEvent.click(groups[3]!); // Cyberpunk
      fireEvent.click(within(form).getAllByRole("button", { name: "Select whole collection" })[4]!); // Surreal
      fireEvent.click(within(form).getByRole("button", { name: "Add selected artwork originals" }));
      fireEvent.click(within(form).getByRole("button", { name: "Use selected artworks" }));
      expect(within(form).getByLabelText("Preview")).toHaveTextContent("8 file(s) · 8 artwork(s)");
      expect(within(form).getByRole("option", { name: "Published on Payhip" })).toBeDisabled();
      fireEvent.click(within(form).getByRole("button", { name: "Save product" }));
      await waitFor(() => expect(server.calls).toEqual(["save"]));
      const saved = server.products.at(-1)!;
      expect(saved).toMatchObject({
        id: "cyber-and-surreal-wallpaper-bundle",
        type: "wallpaper-bundle",
        price: 9.5,
        collectionIds: ["cyberpunk-future-worlds", "surreal-experimental"],
        status: "draft",
        payhip: {},
      });
      expect(saved.files).toHaveLength(8);
      expect(saved.files.every((f) => f.startsWith("originals/collections/"))).toBe(true);
      expect(saved.previewImages.every((f) => f.startsWith("images/collections/"))).toBe(true);
      expect(saved.previewImages).toHaveLength(8);
    } finally {
      page.unmount();
    }
  });

  it("shows validation errors without contacting the server", async () => {
    const page = await renderProducts();
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add product/ }));
      const form = screen.getByRole("form", { name: "Add product" });
      type(within(form).getByLabelText("Price"), "abc");
      fireEvent.click(within(form).getByRole("button", { name: "Save product" }));
      expect(within(form).getByRole("alert")).toHaveTextContent(
        "Please fix the highlighted fields.",
      );
      expect(within(form).getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
      expect(within(form).getByLabelText("Price")).toHaveAttribute("aria-invalid", "true");
      expect(server.calls).toEqual([]);
    } finally {
      page.unmount();
    }
  });

  it("records a Payhip listing only with a real product URL, then allows publishing", async () => {
    const page = await renderProducts();
    try {
      const detail = await screen.findByRole("complementary", { name: "Product details" });
      const listingForm = within(detail).getByRole("form", { name: "Record Payhip listing" });
      type(
        within(listingForm).getByLabelText("Payhip product URL"),
        "https://payhip.com/Artvisionarystore",
      );
      fireEvent.click(
        within(listingForm).getByRole("button", { name: "Mark as listed on Payhip" }),
      );
      await waitFor(() =>
        expect(within(listingForm).getByLabelText("Payhip product URL")).toHaveAttribute(
          "aria-invalid",
          "true",
        ),
      );
      expect(server.products[0]!.payhip).toEqual({});

      type(within(listingForm).getByLabelText("Payhip product URL"), "https://payhip.com/b/DfW4x");
      expect(within(listingForm).getByLabelText("Product key")).toHaveValue("DfW4x");
      fireEvent.click(
        within(listingForm).getByRole("button", { name: "Mark as listed on Payhip" }),
      );
      await within(detail).findByText("Recorded as listed on Payhip");
      expect(server.products[0]!.payhip).toMatchObject({
        url: "https://payhip.com/b/DfW4x",
        productKey: "DfW4x",
      });
      expect(within(detail).getByRole("button", { name: /Delete/ })).toBeDisabled();

      fireEvent.click(within(detail).getByRole("button", { name: "Set status to Published" }));
      await waitFor(() => expect(server.products[0]!.status).toBe("published"));
    } finally {
      page.unmount();
    }
  });

  it("deletes a product only after confirmation", async () => {
    const page = await renderProducts();
    try {
      const detail = await screen.findByRole("complementary", { name: "Product details" });
      fireEvent.click(within(detail).getByRole("button", { name: /Delete/ }));
      const confirm = within(detail).getByRole("group", { name: /Delete/ });
      fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
      expect(server.calls).toEqual([]);
      fireEvent.click(within(detail).getByRole("button", { name: /Delete/ }));
      fireEvent.click(within(detail).getByRole("button", { name: "Yes, delete product" }));
      await waitFor(() => expect(server.calls).toEqual(["delete"]));
      expect(server.products.map((p) => p.id)).not.toContain("dark-fantasy-phone-wallpapers");
      expect(server.products).toHaveLength(productsData.length - 1);
      expect(content.artworks).toHaveLength(24);
    } finally {
      page.unmount();
    }
  });
});
