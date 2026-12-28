# The Other Side

Debate practice for people who have never debated. Pick a topic and a side, and a rival argues back.

## What it does

- Three rivals: Rookie (easy), Rebel (medium) and Ace (hard)
- 48 topics, or type your own
- Four-round matches, then a judge scores you out of 40 and tells you what to practise
- Hints, a step-by-step point builder, and a warm-up game about spotting bad arguments
- Replies read aloud, and a sketchbook of your scores and stamps

## Run it on Windows

1. Install [Node.js](https://nodejs.org) 24.2 or newer.
2. Get a free Gemini key from [Google AI Studio](https://aistudio.google.com/apikey).
3. Make a file called `.env` in this folder with one line: `GEMINI_API_KEY=your key`
4. Double-click `start.bat`. It opens http://localhost:3000 in Microsoft Edge, which has the natural voices.

On other systems, run `npm start` and open http://localhost:3000. Run the tests with `npm test`.

## Put it online with Vercel

1. Import this repository in Vercel.
2. In the project's settings, add an environment variable called `GEMINI_API_KEY` with your key as the value.
3. Redeploy, because new variables only apply to new deployments.

## Good to know

- Never share or upload your `.env` file. Git is set to ignore it.
- On Gemini's free plan, Google can use what you type to improve its products, so leave out personal details.
- Replies can include facts from Wikipedia, with a link to the page.
- Online, each visitor gets about 60 requests an hour. There is no login, so anyone with the link shares your free Gemini limit.

## Credits

Characters drawn by Pablo Stanley, from [Transhumans](https://www.transhumans.xyz/) (CC0).
