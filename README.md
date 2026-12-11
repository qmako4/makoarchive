# MakoArchive

A curated catalogue with QC photos, batch notes, a haul estimator and one-tap links to six shopping agents.
Built with **Vite + React + TypeScript + Tailwind CSS**, ready to deploy on **Cloudflare Pages**.

## Quick start

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-checks, then builds to dist/
npm run preview   # serves the production build
```

## 1. Add your referral codes (do this first)

Open **`src/config/agents.ts`** and replace the placeholder codes:

| Agent       | Placeholder          | Query param used     |
|-------------|----------------------|----------------------|
| Kakobuy     | `YOUR_KAKO_CODE`     | `affcode`            |
| AllChinaBuy | `YOUR_ACB_CODE`      | `partnercode`        |
| Superbuy    | `YOUR_SUPERBUY_CODE` | `partnercode`        |
| OopBuy      | `YOUR_OOPBUY_CODE`   | `inviteCode`         |
| CSSBuy      | `YOUR_CSSBUY_CODE`   | `promotionCode`      |
| CNFans      | `YOUR_CNFANS_CODE`   | `ref`                |

Every **Buy on …** button, the **Link Converter** and the **Copy Formatted Haul List** output go through
`buildAgentUrl(rawUrl, agentId)` in that file. If an agent changes its URL format, edit its entry in
`BUILDERS` there. **Click one link per agent after deploying to confirm your code is credited**, because agents
change their URL formats from time to time.

The default agent is set by `DEFAULT_AGENT` (Kakobuy). A visitor's choice is saved in `localStorage`.

## 2. Add your products

Edit **`src/data/items.ts`**. Each item has:

- `sourceUrl`: the raw Taobao / Weidian / 1688 link (the 12 demo items use dummy IDs, so replace them)
- `priceCny`, `weightGrams`, `tier` (`BUDGET` | `STANDARD` | `TOP`)
- `images`: multi-angle studio shots for the gallery
- `variants`: `{ name, image, filter? }` colourways or batches (`filter` is only a demo tint, so drop it for real photos)
- `sizes`, `notes`, `bestSeller`, `clicks`
- `qcImages`: warehouse QC photos (an empty array hides the QC badge)

The demo images are Unsplash placeholders. Swap them for your own photos, ideally hosted in `public/` or on
Cloudflare Images/R2.

## 2a. Import a product from a Yupoo album

```bash
npm run import -- "https://<seller>.x.yupoo.com/albums/<id>"
# optional: --title "Denim Tears AF1" --tier TOP --category shoes --price 160
#           --skip 2-8   (leave out photos by number, e.g. the seller's "how to order" picture)
#           --no-white   (keep the green backgrounds)
```

This reads the album title and description, finds the original Weidian / Taobao / 1688 link,
downloads the photos into `public/products/<slug>/` and adds a **draft** entry at the end of
`src/data/items.ts`. The album cover becomes the thumbnail. Each photo is kept as a QC photo, and a copy
with the green cloth turned white is used for the product gallery (`public/products/<slug>/white/`).
Close-ups where the product runs off the edge of the photo stay QC photos only, since they look chopped
off on white; the tool lists them when it finishes.

The cutout uses a small open shape model (IS-Net, the one rembg uses) together with colour cleanup, so
black shoes, contact shadows and the measuring tape come out right. The first run sets it up by itself:
it installs its runtime into `scripts/ml/` and downloads the model (about 180 MB) to `~/.cache/makoarchive/`.
None of that is part of the site build. Without it (offline, say) the tool falls back to colour only.
It still works best when the product itself isn't green; look over the results.

To redo the white shots of a product that is already in the catalogue:

```bash
npm run rewhite -- <slug>                  # e.g. npm run rewhite -- dior-b30-sneaker-white
npm run rewhite -- <slug> --skip 12-14,27  # keep some photos (box, packaging) out of the gallery
```
Check the title, price, tier and category, and delete any photos you don't want, then run `npm run dev`.

## 2b. Add a product from your phone (/admin)

Open **`https://makoarchive.pages.dev/admin`**, sign in, paste a Yupoo album link (or a Taobao, Weidian or 1688 link: those sites often block servers, so you may need to type the title and add photos from your phone) and press **Load product**.
For a Taobao, Weidian or 1688 link, the listing often shows only stock pictures, so the page also searches the seller's
Yupoo store for albums that mention the same listing and shows them under **Real photos on Yupoo**: tap the right one to use
its real photos on the green cloth (the pasted link stays as the source link). If only one album matches it is used straight away.
The stores searched are set by the optional plain variable `YUPOO_STORES` (comma separated, e.g. `woodtableguy888, otherseller`;
default `woodtableguy888`).

The page reads the album (title, price guess, sizes, Weidian / Taobao link, photos), makes the white-background
shots on your device, and shows everything as an editable draft. Untick **Keep as QC pics** to publish the photos without a QC section. Tap photos to leave them out, ★ to make one the
cover, then press **Publish**. That saves the photos and the new entry in `src/data/items.ts` to GitHub in one
commit, and Cloudflare redeploys the site in about 1–2 minutes.

It needs two secrets in **Cloudflare → Workers & Pages → makoarchive → Settings → Variables and Secrets**
(set as *Secret*, for Production and Preview). They never go in the repo:

| Name             | Value                                                                                  |
|------------------|----------------------------------------------------------------------------------------|
| `ADMIN_PASSWORD` | the password for /admin                                                                |
| `GITHUB_TOKEN`   | a fine-grained GitHub token, only for this repo, with **Contents: Read and write**     |

Optional plain variables: `YUPOO_STORES` (see above), `GITHUB_BRANCH` (default `main`; set another branch to test without touching the live
site) and `GITHUB_REPO` (default `qmako4/makoarchive`). The code is in `src/admin/` and `functions/api/admin/`.
For local testing put the same names in a `.dev.vars` file (git-ignored) and run
`npm run build && npx wrangler pages dev dist`.

## 2c. Categories

**Putting a product in a category.** When you add a product at /admin, the category is guessed from its title (a "Yeezy Slide"
goes to Slides & Sandals, a "Gucci belt" to Belts) and you can change it in the **Category** picker before you publish.
Picking a category also fills in its usual sub-category, weight and sizes unless you typed your own.
To move products that are already in the shop, open the **Categories** tab at /admin, pick a new category for each
product (the **Show** picker narrows the list to one category) and press **Save**: every change goes to GitHub in one
commit and the shop updates after Cloudflare redeploys.

**Adding or renaming a category.** All categories live in **`src/config/categories.ts`**: one line each with its name, the
title words that guess it, and the defaults for a new product. The shop's category circles, the admin pickers and the
publish check all read that list, and a category only shows in the shop once it has a product. `scripts/import-yupoo.mjs`
keeps a copy of the ids and guesses, so update it too.

## 3. Currency & shipping

`src/config/currencies.ts` holds the static CNY → GBP/USD/EUR rates (`perCny`) and the shipping estimate model
(`SHIPPING`: packaging grams, first 500 g price, each extra 500 g). Update the rates every so often.

## 4. Deploy: GitHub → Cloudflare Pages

1. Push this folder to a GitHub repo:
   ```bash
   git init && git add . && git commit -m "MakoArchive"
   git branch -M main
   git remote add origin https://github.com/<you>/makoarchive.git
   git push -u origin main
   ```
2. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git** and pick the repo.
3. Build settings:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable (optional): `NODE_VERSION = 20`
4. Deploy. Every push to `main` redeploys automatically, and pull requests get preview URLs.

`wrangler.toml` sets `pages_build_output_dir = "dist"`, so you can also deploy from the CLI:

```bash
npm run build
npx wrangler pages deploy
```

`public/_redirects` sends every path to `index.html`, so deep links such as `/item/court-low-leather-sneaker`
work on refresh.

## Project structure

```
src/
  config/agents.ts         agents, brand colours, referral codes, buildAgentUrl, link parsing
  config/currencies.ts     currencies, conversion, shipping estimate
  context/AppContext.tsx   agent / currency / theme / haul state (persisted)
  data/items.ts            categories + catalogue
  lib/                     router, storage, clipboard, small hooks
  components/
    Navbar.tsx             monogram, nav, currency pill, theme toggle, agent switcher, haul button
    HeroSearch.tsx         serif hero + search + Paste Link
    CategoryStrip.tsx      circular category thumbnails
    ProductCard.tsx        catalogue card + grid
    ProductDetailView.tsx  product page: gallery, swatches, sizes, CTA, notes, QC grid, related
    Lightbox.tsx           full-screen QC viewer (keyboard + click-to-zoom)
    HaulDrawer.tsx         haul estimator slide-over
    LinkConverterModal.tsx paste any link → links for all six agents
```

---
Independent catalogue. Not affiliated with any brand or shopping agent.
