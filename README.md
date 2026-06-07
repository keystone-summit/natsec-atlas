# US National Security — Atlas & Trainer

A two-part interactive learning suite on the 2026 foreign-policy / national-security landscape. Everything is **self-contained HTML** — no server, no database, no internet connection required to run. Just open the files in a browser.

---

## What's in this folder (3 files)

| File | What it is |
|------|------------|
| **index.html** | The landing page. Links to both tools. This becomes your homepage when hosted online. |
| **trainer.html** | The full learning trainer: Briefs, interactive map with country dossiers, threats (cartels/terror groups), NGOs, linkage diagrams, a curated 2026 event-heat layer, scenarios, quiz, progress tracker, and a clickable glossary. |
| **map.html** | A standalone full-screen reference world map: all 177 countries colored by continent, real ocean & sea geometry with named waters, and continent groupings (including Eurasia). |

Keep all three files **in the same folder** — `index.html` links to the other two by filename, so they must stay together.

---

## To use them right now (no internet)

Double-click **index.html** — it opens in your browser and links to the other two. Or open `trainer.html` / `map.html` directly. That's it.

---

## To put them ONLINE (so you can open from any device via a web link)

You have several options, easiest first. All three files must be uploaded **together**.

### Option A — Netlify Drop (easiest, free, ~2 minutes)
1. Go to **app.netlify.com/drop** in your browser.
2. Drag this **entire folder** onto the page.
3. Netlify gives you a live link instantly (e.g. `your-site-name.netlify.app`).
4. Done — that link opens `index.html` automatically and works on any device.
   *(Free Netlify account lets you rename the site and keep it permanent.)*

### Option B — GitHub Pages (free, permanent, slightly more setup)
1. Create a free account at **github.com**.
2. Make a new repository (e.g. `natsec-atlas`).
3. Upload all three files to it.
4. In the repo: **Settings → Pages → Source: main branch → Save**.
5. After a minute, your site is live at `https://your-username.github.io/natsec-atlas/`.

### Option C — Cloudflare Pages (free)
Similar to Netlify: create a Cloudflare account, connect a GitHub repo or upload directly, and it serves the folder at a live URL.

### Option D — Any web host you already have
If you have a website / hosting (e.g. through a domain provider), just upload these three files into a folder via their file manager or FTP. Visit that folder's URL.

---

## Notes

- **Mobile-friendly:** both tools support touch — drag to pan, pinch to zoom.
- **Updating later:** these are static files. To update content, replace the file with a new version (keep the same filename so links keep working).
- **Disclaimer:** Educational self-study tool. Content reflects open-source reporting and US government sources as of early–mid 2026, simplified for learning. The "power" and "friendliness" scores are illustrative composites, not official indices. Map geometry is from Natural Earth (public domain). Verify specifics against primary sources before relying on them.
