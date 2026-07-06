# Hostleaf — Meta ad creatives

Four on-brand ad creatives (dark violet, matching the landing page + OG image).
The hero visual is an **AI assistant using Hostleaf over MCP**: someone asks the
agent to host a folder, it calls Hostleaf, and a live link comes back — showing
off a real differentiator instead of implying a CLI. Each `.html` is
self-contained and editable; each `.png` is the rendered export at **2×
resolution**, ready to upload to Meta Ads Manager.

To re-export after editing HTML: open the file in a browser and screenshot the
`.ad` element (it's a fixed pixel size), or use any headless-Chrome shot tool
(e.g. `npx playwright screenshot --viewport-size=1080,1080 01-square-zip.html out.png`).


| File                | Placement                              | Export size (2×) | Aspect | On-image message                               |
| ------------------- | -------------------------------------- | ---------------- | ------ | ---------------------------------------------- |
| `01-square-zip`     | Feed / Explore (primary)               | 2160 × 2160      | 1:1    | "Stop emailing zip files."                     |
| `02-square-link`    | Feed (A/B variant)                     | 2160 × 2160      | 1:1    | "Share static sites with a link."              |
| `03-landscape-link` | Link ads / right column / desktop feed | 2400 × 1256      | 1.91:1 | "From HTML file to a link your team can open." |
| `04-story-vertical` | Stories / Reels                        | 2160 × 3840      | 9:16   | "Just ask your agent."                         |


`01` and `02` are the same size but **different compositions and hooks** — run
them against each other as your first A/B test (pain-point vs. product angle).
All four share the same AI-chat proof visual.

## Ad copy to pair with each (Meta text fields)

The image carries the hook; the copy fields below go in Ads Manager. CTA button: **Sign up**.

**01-square-zip** (pain-point angle)

- Primary text: *Zipping a build and emailing it around is the slow way to share a demo. Drop the folder into Hostleaf and send one link instead — live in seconds, public or locked to your team.*
- Headline: *Share static sites with a link*

**02-square-link** (product angle)

- Primary text: *Drop an HTML file or folder, get a shareable URL in seconds. No build pipeline, no repo, no waiting on a deploy. Public, private, or invite-only.*
- Headline: *From HTML file to a live link*

**03-landscape-link** (link ad)

- Primary text: *PMs and designers shouldn't need a deploy pipeline to share a prototype. Hostleaf turns a folder of static files into a real URL your team can open — instantly.*
- Headline: *Static site hosting, one link away*

**04-story-vertical** (Reels/Stories)

- Primary text: *Just ask your AI agent to host it. Connected over MCP, Hostleaf puts your static site on a live link in seconds.*
- Headline: *Static site hosting for AI agents*



## Notes

- **Story safe zones:** Instagram overlays its own UI on the top ~250px and
bottom ~340px of a 9:16 story. The headline and chat window sit in the safe
middle; the "Start free" button near the bottom may be partially covered by
Instagram's caption/CTA bar — that's fine since Meta renders its own CTA
sticker there anyway.
- **Fonts** load from Google Fonts (Geist + Geist Mono, the brand faces). Keep a
network connection when re-screenshotting so text renders in Geist, not the
system fallback.
- **The chat window is an illustrative mock** of the real MCP flow (`Assistant`
→ `Hostleaf · create_project · upload` → live URL). The tool names match the
actual MCP server actions; the "Assistant" label is generic on purpose so it
reads for any agent (Claude, Cursor, etc.). No CLI is shown or implied.
- **Targeting note:** the AI-agent angle is sharpest for a developer/AI-tool
audience. For a broader PM/designer audience who may not use MCP, consider a
drag-and-drop dashboard variant — ask and I'll add one.

