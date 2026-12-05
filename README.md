# Ankara Fashion — Public Storefront (`ankara-public` v3.1)

Zero-build static storefront (`Store` + `Pick` links) for **GitHub Pages**, connected to your private Google Sheets + Apps Script JSON API.

## Quick Deploy to GitHub Pages
1. Create a **Public** GitHub repository (e.g., `ankara-public`).
2. Upload all files from this folder directly to the repository root (no `npm` or build step needed).
3. Go to **Settings → Pages → Branch: `main` → `/ (root)` → Save**.
4. Copy your live GitHub Pages URL (or custom domain) into **Internal Admin → Master Settings → Public Store URL** and click Save.

## Custom Domain (Optional)
- In GitHub **Settings → Pages → Custom domain**, enter your domain (e.g., `ankarafashion.lk`) and point your DNS `A` / `CNAME` records to GitHub Pages.
- **Important:** Never overwrite the `CNAME` file in GitHub when uploading future updates (that is why this package includes `CNAME.example` instead of `CNAME`).
