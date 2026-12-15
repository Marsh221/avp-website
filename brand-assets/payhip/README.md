# AVP Payhip storefront assets

Rendered by `scripts/render-payhip-kit.ts` (uses sharp and the AVP fonts), or interactively from the
dev-only studio page **Studio → Payhip kit** (`/avp-website/studio/brand`).

| File | Size | Use in Payhip |
| --- | --- | --- |
| `avp-profile.png` | 1200 × 1200 | Profile / logo image (shown as a circle) |
| `avp-profile.svg` | vector | Master of the profile emblem (for print or other platforms) |
| `avp-store-banner.png` | 2560 × 1080 | Homepage hero banner with headline |
| `avp-store-banner-art-only.png` | 2560 × 1080 | Banner without text (if the theme overlays its own heading) |
| `avp-about.png` | 1600 × 1200 | About Art Visionary Pixel section image |
| `product-<id>.png` | 1600 × 1600 | Product cover for each product (set Payhip aspect ratio to Square) |

Downloadable product files are not stored here; they are in the git-ignored `studio-files/packages/`.
