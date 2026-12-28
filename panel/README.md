# Website panel

A private page where Ashraf & Co change the estimator's rates, the website's pictures and the words under them, the pictures added to the Projects page, and the home page video. It is not part of the public website.

## How it works
Phone -> Google sign-in -> Worker (checks who it is, checks every value) -> one commit on `main` -> GitHub Pages publishes it.
The website stays static and works without the panel. The panel can write only:

| File | What |
|---|---|
| `data/rates.json` | Every rate and pricing rule. `confirmed` becomes true only through the separate confirm step, which puts prices live. |
| `data/photos.json` | The words under the fixed pictures. The pictures listed there are replaced in place, at exactly `w` x `h`. |
| `data/gallery.json`, `img/added/` | Pictures the client adds, newest first: `[{"id","file","caption","w","h"}]`. `id` is the first 10 characters of the file's Git hash, `file` is `img/added/<id>.webp`. 900x1200, 1200x900 or 1000x1000, WebP, 24 at most. |
| `data/hero.json`, `hero/hero.mp4`, `hero/hero-video.webp` | The home page video: 12 seconds, no sound, 4 MB at most. `hero/hero-still.webp` is never touched. |

Each change is listed under Past changes and can be undone there. Git keeps old files, so a removed picture leaves the website but stays in this public repository's history.

## Files
- `worker.js`, `wrangler.toml`: the server.
- `public/`: the page. `check.js` holds the rates list, limits and typing checks, and the server uses it too.
- `test/`: `node --test panel/test/panel.test.js`. Needs the website's `data/` and `img/`.
- `preview/`: `python3 build.py` makes one file to try the panel without any account.
- `public/webp_enc.*` is @jsquash/webp (Apache-2.0), for iPhones, which cannot write WebP. `public/shrink.js` is Mediabunny 1.66.8 (MPL-2.0), built with esbuild from `preview/shrink-entry.js`.

## Setup
Cloudflare builds the Worker from `main`, with root directory `panel` and build watch path `panel/*`, so the panel's own saves do not rebuild it.
Google: an OAuth client of type Web application, with the redirect address `https://<the panel's address>/login/done`. The app can stay in Testing, because it asks only for the email address. Google deletes clients that nobody has used for six months.
Four secrets, typed into Cloudflare with the type Secret (a deploy removes plain text ones) and never written here:
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: from that Google client. Changing the secret signs everyone out.
- `GITHUB_TOKEN`: a fine-grained key made by the repository owner's account, for this repository only, Contents read and write.
- `EDITORS`: who may enter, as `email=Name, email=Name`. Commits hold the name, never the address, because this repository is public.

A sign-in lasts 12 hours. `EDITORS` is checked on every request, so taking someone off the list works as soon as Cloudflare has saved it. If a sign-in secret or `EDITORS` is missing, the Worker refuses everyone.

## Not tested yet
A real Cloudflare account, a real Google sign-in, saving to the real repository, a real iPhone, and the free plan's 10 ms processing limit.
