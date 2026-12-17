# Call Sheet

A tiny call sheet app for a film shoot. Enter the shoot day, add scenes and cast, and get a clean mobile-friendly sheet in time order.

**Live demo:** _add your Netlify / Vercel / GitHub Pages link here_

## Features
- Shoot day: title, date, location, general call time, notes
- Scenes (number, description, time) and cast (name, character, call time)
- Call sheet view: everything merged into one list sorted by time; rows without a time show as TBC at the end
- Saves automatically in the browser (localStorage). No sign-in
- **Share:** the whole sheet is encoded into the link (`#s=...`), so anyone can open it on their phone with no backend. Uses the native share sheet on phones, copies the link otherwise
- **Print / PDF:** print stylesheet hides the editor
- **Paste a scene list:** paste plain text such as `Sc 12 - INT. KITCHEN - Maya argues - 9:30am` and scenes are filled in
- Automated tests for time parsing, sorting, the paste parser and share links

## Run it
No build step. Open `index.html`, or serve the folder:

    npx serve .

## Tests
Needs Node 18+:

    npm test

## Deploy
Drag the folder onto Netlify Drop, or push to GitHub and enable Pages. It is just static files.

## Decisions
- Plain HTML/CSS/JS, no framework: the app is small and a build step would only add risk.
- Logic lives in `logic.js` as pure functions, so it is testable in Node without a browser.
- The paste helper is rule-based (regex), so it works offline and costs nothing. A next step would be an LLM fallback for messy formats such as full screenplay breakdowns.
- Share links hold the data in the URL. Trade-off: very large sheets make long links, and a shared link is a snapshot, not live-synced.

## Known limits / next steps
- No multi-day support or reordering by hand
- Shared links are read-only snapshots
- Add an LLM-powered import for free-form text

## How I used AI tools
_Edit this to be accurate for you._ I used Claude to help plan the structure, generate the first version of the code and tests, and I reviewed, ran and adjusted the result myself. I tested on my phone and checked the edge cases (bad times, empty rows, unicode in share links).
