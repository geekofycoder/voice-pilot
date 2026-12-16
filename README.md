# Voice Pilot

Talk to any web page and it acts. A bookmarklet: say "scroll down", "click Pricing", "type hello" or "go back".
It uses no API key and no model. Speech recognition comes from the browser (Chrome and Edge), and a fixed command
grammar ported from [Freefall](https://github.com/walidboulanouar/freefall) (MIT) turns the words into actions.

**Install:** open https://geekofycoder.github.io/voice-pilot/ and drag the 🎙 Voice Pilot button to your bookmarks bar.

## Develop

- `pilot.js`: the whole bookmarklet (grammar, page actions, panel). Use block comments only.
- `page.html`: the install page template.
- `node build.mjs`: writes `index.html` with the bookmarklet inlined. Commit `index.html`, because it is what the site serves.
- `node test.mjs`: grammar tests.

## Branches

- `main` is live. GitHub Pages serves this branch's root.
- `dev` is for work in progress. Merge `dev` into `main` to publish.
