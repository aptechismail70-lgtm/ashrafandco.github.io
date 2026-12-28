# Ashraf & Co website

A static site published by GitHub Pages from the `main` branch. There is no build step: edit a file on `main` and it goes live in a minute or two. All links are relative, so it works at the github.io address and on a domain.

| File | What it is |
| --- | --- |
| index, projects, estimate, about, contact .html | The five pages. The menu, footer and phone bar are repeated in each one, so change them in all five and in 404.html. |
| style.css, site.js | Design and behaviour shared by every page |
| estimate.css, estimate.js, calc.js | The price estimator. calc.js does the sums. |
| data/, img/, hero/ | Rates, photos and video. The admin panel changes these. |
| 404.html | Shown for a wrong address |

## Files the admin panel writes

- `data/rates.json`: every price and pricing rule, explained below.
- `data/photos.json`: the fixed picture places and their captions. A new picture replaces the file in `img/` under the same name and at the same size.
- `data/gallery.json`: pictures added to the Projects page, newest first, 24 at most. Each is `{"id":"10 characters, 0-9 a-f","file":"img/added/ID.webp","caption":"2 to 60 characters","w":900,"h":1200}`. Sizes are 900x1200, 1200x900 or 1000x1000. Entries that break these rules are not shown.
- `data/hero.json`: `{"video":null}`, or the first 8 characters of the video's code. The video is `hero/hero.mp4` with `hero/hero-video.webp`. `hero/hero-still.webp` always stays.

## When a domain is added

Set it in the repository's Pages settings. Then replace the address in the `og:image` line of each page.

## data/rates.json

Rates are whole rupees per foot unless stated. Fitting is included, transport is not.

| Key | Meaning |
| --- | --- |
| confirmed | false: the website shows no prices and takes every request for a quotation. true: prices are live. The panel sets it when the client confirms the rates. |
| checked | Day the rates were last saved or confirmed, YYYY-MM-DD. Prices switch off 45 days after it. |
| rules.smallSide | Pieces with a side under this many feet may be charged on their outline (running feet). |
| rules.smallRule | "higher": outline or area, whichever is more. "any": outline when either side is under smallSide. "both": outline only when both sides are under it. A 3 x 10 ft window is charged on 30, 26 and 30 ft. |
| rules.maxSquareFeet, rules.maxPieces | A request above either gets no price and asks for a site visit. |
| hide | Window qualities not offered, such as ["colorbox"]. Names: economy, deluxe, box, colorbox. At least one must stay. |
| windows | Sliding and fixed windows. economy has one rate, standard. deluxe, box and colorbox each have mm09 (0.9mm aluminium) and mm12 (1.2mm). mm09 must not be higher than mm12. Give both or neither. |
| openable | single, double. Used instead of the windows rate. |
| glass12 | plain (not tempered), tempered. 12mm glass fronts, clear glass. |
| extras | Added to the rate: oneWayMirror, flyMesh, tinted, frosted, powderCoating (black and any other coated colour). front12Tinted and front12Frosted are for 12mm glass: fronts and railings. Silver, white, brown and champagne / bronze add nothing. |
| otherWork | door, partition, railing, shutter. |
| doorFittings | door, partition, front. Rupees for each door, for its handle, lock and hinges. null: the page says they are not in the price. 0: included in the rate. An aluminium door wider than 3.6 ft counts as two doors, over 7.2 ft as three. |

**null means no rate yet**: the page takes that request without a price, also when confirmed is true. Put a number in and the price appears, with no code change.
Every key must be present. Rates and rules must be above 0. Extras and doorFittings may be 0, which means free or included, not missing.
If any value is wrong, the page shows no prices at all and still takes requests.
