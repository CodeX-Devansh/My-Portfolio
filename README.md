# Devansh Gupta | Portfolio

A fast, dependency-free portfolio site: plain HTML, CSS and JavaScript. No build step.

## Structure

```
portfolio/
├── index.html          Page content and structure
├── css/
│   ├── styles.css      Design tokens (colours, easing), layout, components, dark mode
│   ├── chat.css        Chat widget styles
│   └── glass.css       Liquid-glass layer (delete its <link> in index.html to turn it off)
├── js/
│   ├── config.js       Links and chat API URL (edit this to change them)
│   ├── main.js         Link rendering and the interactive agent-graph demo
│   └── chat.js         Chat widget logic
├── assets/
│   ├── favicon.svg
│   └── img/            Project thumbnails (WebP, 720–960px wide)
├── backend/            Chatbot API (FastAPI) with placeholders for your LLM/RAG code. See backend/README.md
├── .editorconfig
├── .gitignore
└── README.md
```

## Run locally

Open `index.html` in a browser, or serve the folder so paths behave like production:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Chatbot

The widget works in demo mode with no backend. To connect your own: fill in `backend/app/agent.py`, run the API, and set `apiUrl` in `js/config.js`. Details in `backend/README.md`.

## Common edits

| To change | Edit |
| --- | --- |
| Profile, project or demo links, chat API URL | `js/config.js` |
| Text, jobs, projects | `index.html` |
| Colours, fonts, spacing | the `:root` tokens at the top of `css/styles.css` |
| Add a project image | put a ~720×450 `.webp` in `assets/img/` and add an `<img class="thumb">` to the card |
| Graph demo steps and timing | `js/main.js` |

## Deploy

Any static host works; there is nothing to build.

- **Netlify**: drag the folder onto app.netlify.com/drop.
- **GitHub Pages**: push to a repo, then Settings → Pages → deploy from `main` / root.
- **Vercel**: import the repo, framework preset "Other", no build command.

## Design and motion notes

Motion follows a simple gate: how often is it seen, what is it for, can it stay fast, and does it help or hinder reading. Anything that failed was left out.

| Where | Motion | Why |
| --- | --- | --- |
| Agent graph | Edges draw, nodes land as the line arrives, the score appears at the decision node, outcome is green or amber | The one place motion explains something. Starts only on click, plus one quiet auto-run after 2.8s |
| Hero | One staggered entrance, then the underline draws once | Seen once per visit, so it can be generous |
| Sections | Scroll reveal with shrinking gaps (0, 90, 160, 215…ms), once per container | A wave, not a metronome. Nothing blocks clicks |
| Header | Translucent blur, hairline after scroll, nav underline follows the section in view | Wayfinding |
| Theme toggle | Colours ease for 300ms only while toggling, icons crossfade | No flash on load, no abrupt brightness jump |
| Buttons, chips | `scale(.97)` on press; hover only on devices that can hover | Feedback without false affordances |
| Chat panel | Scales from its button, 200ms in and 140ms out | Spatial consistency |

Deliberately not animated: nav links (used constantly), the experience timeline (information the reader scans), project text, keyboard actions such as Escape and Enter, and any cursor-following effect.

Everything respects `prefers-reduced-motion` (fades only, no movement or delays) and `prefers-reduced-transparency`.

Liquid glass (`css/glass.css`): a static colour field sits behind the page so the glass has something to refract. Glass is used only on floating or interactive layers: the header capsule, the demo card, the toggle thumb, hero buttons and the chat. Content-heavy cards stay solid, and glass is never stacked on glass. Larger surfaces get thicker material (more blur, deeper shadow). The chat panel materializes by animating blur and scale together. Falls back to solid surfaces when `backdrop-filter` is missing or the user prefers reduced transparency or more contrast.

Other details: one typeface with size-specific tracking (tighter as text grows), `text-wrap: balance` on headings, layered card shadows with a bright top edge, light and dark themes, safe-area insets for notched phones.

## Suggested next steps

1. Add `<meta property="og:*">` tags and a 1200×630 share image once the site has a final URL.
2. Add a short case study page for the ticket-resolution agent.
3. Move to Vite or Astro only if the site grows beyond a handful of pages.
