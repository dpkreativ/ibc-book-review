# The Iroko Circle

A curated collection of book reviews and discussion questions for African literature — spanning Nigeria, Kenya, Ghana, Uganda, Zimbabwe, and beyond. Each review includes a synopsis and an interactive carousel of discussion questions.

## Features

- **Book review pages** with synopsis, cover art, genre tags, and JSON-driven discussion questions
- **Live Session carousel** with top progress bar, 5-minute facilitator countdown timer, keyboard navigation, and discussed-state persistence (`localStorage`)
- **All Questions / Full Bank view** for browsing every question at a glance and jumping straight into Live Session
- **Double-feature mode** (`/douala-x-the-naming/`) with tabbed dual-book hero, 5-block pacing bar, spoiler shields, expandable backup follow-ups, and Companion Guide modal (Anchor Poems & Glossary)
- **Staggered heading animation** on load (GSAP)
- **Floating back button** that stays visible while scrolling
- **Search & filter** books by title or author
- **Responsive design** built with Tailwind CSS v4
- **Clean, readable typography** (Lato)

## Books Reviewed

| Title | Author |
|---|---|
| A Long Way from Douala & The Naming | Max Lobe & Chinua Ezenwa-Ohaeto |
| Brotherhood | Mohamed Mbougar Sarr |
| This September Sun | Bryony Rheam |
| A Kind of Madness | Uche Okonkwo |
| Bitter Honey | Lolá Ákínmádé |
| Sweet Medicine | Panashe Chigumadzi |
| Sugar Daddy Chronicles: Lewa | Tomilola Coco Adeyemo |
| Tiny Things Are Heavier | Esther Ifesinachi Okonkwo |
| The Smart Money Woman | Arese Ugwu |
| Kill Me Quick | Meja Mwangi |
| The River and The Source | Margaret A Ogola |
| David Mogo, God Hunter | Suyi Davies Okungbowa |
| Hafsatu Bebi | Fatima Bala |
| Abyssinian Chronicles | Moses Isegawa |
| Murder at Cape Three Points | Kwei Quartey |
| My Life as a Chameleon | Diana Anyakwo |

## Tech Stack

- **HTML5** — semantic markup with SEO/OG/Twitter metadata
- **Tailwind CSS v4** — utility-first styling (loaded via CDN)
- **GSAP** — heading text animation
- **Vanilla JavaScript + JSON** — shared review engine (`script.js`) & per-book `<slug>-review.json` data files
- **Google Fonts** — Lato

## Getting Started

No build step required. Serve the directory with any static file server:

```bash
npx serve .
```

## Project Structure

```
.
├── index.html                           # Homepage with book grid
├── styles.css                           # Shared animations, theme utilities & timer styles
├── script.js                            # Shared JSON-driven review engine (Live Session + All Questions)
├── tibc_logo.png
├── tribal_art.png
└── <book-slug>/
    ├── index.html                       # Book review page shell
    ├── <book-slug>-review.json          # Book metadata, theme tokens & discussion questions
    └── book_photo.jpg                   # Book cover image
```

## License

MIT
