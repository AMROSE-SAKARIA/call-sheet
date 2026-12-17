# Call Sheet

A tiny call sheet app for a film shoot. Enter the shoot day, add scenes and cast, and get a clean mobile-friendly sheet in time order.

**Live demo:** _add your Netlify / Vercel / GitHub Pages link here_

## Features
- Shoot day: title, date, location, general call time, notes
- Scenes (number, description, time) and cast (name, character, call time)
- Call sheet view: scenes and cast merged into one list sorted by time; rows without a time show as TBC at the end. Filter by All / Scenes / Cast
- Saves automatically in the browser (localStorage). No sign-in
- Responsive, with hover and focus states, light and dark mode, and reduced-motion support

### Extras
- **Quick fill from text (AI helper):** paste a scene list, a cast list or a whole call sheet and it fills in the shoot day, scenes and cast. It uses Gemini when the user has added their own key, otherwise (or if the call fails) a built-in parser does the job offline.
- **Share:** the whole sheet is encoded into the link (`#s=...`), so anyone can open it on their phone with no backend. Uses the native share sheet on phones, copies the link otherwise
- **Print / PDF:** a print stylesheet outputs just the sheet in black and white
- **Automated tests:** time parsing, sorting, the text parsers, share links and the Gemini request and response handling

## Run it
No build step. Open `index.html`, or serve the folder:

    npx serve .

## Tests
Needs Node 18+:

    npm test

## Deploy
Static files only, so any static host works (Vercel, Netlify, GitHub Pages). There is no backend and no build step.

## AI helper
"Quick fill from text" works out of the box with a built-in reader. For messier text, open "Use your own Gemini key" in that card and paste a free Gemini API key from Google AI Studio. The key is stored only in your browser (localStorage) and requests go straight from the browser to Google, so there is no backend and no key in the code. If there is no key or the call fails, the built-in reader fills the sheet instead and the status line says why. Responses are cleaned by `sanitizeParsed` before they touch the sheet. The default model is set in `app.js` (`DEFAULT_MODEL`).

## Decisions
- Plain HTML/CSS/JS, no framework: the app is small and a build step would only add risk.
- Logic lives in `logic.js` as pure functions, so it is testable in Node without a browser.
- AI is optional and has a fallback, so the app never depends on a paid service or network access. Bring-your-own-key: Gemini is called from the browser with the user's key, so the project stays static files with no secret in the repo and no server to run.
- Share links hold the data in the URL. Trade-off: very large sheets make long links, and a shared link is a snapshot, not live-synced.

## Known limits / next steps
- No multi-day support or manual reordering
- Shared links are read-only snapshots
- Pasted text goes to Google only if the user adds a Gemini key

## How I used AI tools
_Edit this to be accurate for you._ I used Claude to help plan the structure, generate a first version of the code and tests, and to improve the UI. I reviewed and ran everything myself, tested on my phone, and checked edge cases (bad times, empty rows, unicode in share links, date formats).
