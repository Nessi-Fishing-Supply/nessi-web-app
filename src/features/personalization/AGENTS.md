# Personalization

Home's "Just for You" section, and what a visitor has told us about how they fish. No account
needed, no database table: the answers live in one first-party cookie.

## How it fits together

```
JustForYouSection (server)        reads the cookie, own <Suspense>, renders the cards
  └─ JustForYou (client)          Container > Panel tone="band"; the only state is "editing"
       ├─ feed: intro cell + ONE row of cards (2x2 on a phone, 3 / 4 / 5 beside the intro from lg)
       └─ PreferencePicker (lazy) three optional steps: Where, How, What
            └─ StateMap           the real US map (plain SVG, no map library, no tiles)

POST   /api/personalization/preferences   save all answers        (the picker)
PATCH  /api/personalization/preferences   save only the location  (Browse's "Near Me")
DELETE /api/personalization/preferences   forget everything
```

Home is rendered per request, so the cookie is read on the server and the section arrives as HTML
in the right state. Saving sets the cookie from the route handler, then the client calls
`router.refresh()`. Personalized output never goes into a shared cache.

## The cookie

`nessi_prefs`, set only by the server: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` over HTTPS,
400 days. Six `~`-separated fields, lists joined with `*`:

    2~TN~36.2_-86.8~bass*fly~rods*reels~Orvis*G. Loomis
    version ~ state ~ rough position ~ style ids ~ categories ~ brands

- Codes only. Typically 50 to 160 bytes; `MAX_COOKIE_LENGTH` (600) is the ceiling.
- **Never trusted on read.** `parsePreferencesCookie` checks the version and shape, then
  `sanitizePreferences` keeps only allowlisted values. Anything malformed is "no preferences".
- **The position** exists only if the visitor pressed "Use My Location", and only to one decimal
  place (about 7 miles). The server rounds whatever it is sent. Outside the US it is dropped.
- Changing the format: bump `VERSION` in `utils/preferences.ts`. Old cookies then read as empty and
  the picker shows again. Never rename a style id (`config/fishing-styles.ts`): it is stored.

## Location

- We ask first; the browser asks second. `locateVisitor()` is the only call to
  `navigator.geolocation`, and it runs only from a press. Never call it on load or in an effect.
- Nothing leaves the site. Coordinates become a state on our side, from the map's own outlines
  (`utils/state-at.ts`): project the point (`utils/albers-usa.ts`), test it against each shape.
- Every outcome has a line and none is a dead end: found, refused, no signal, timeout, no
  geolocation or an insecure page, outside the country. The map and the State menu never need it.
- Step 2 lists the styles common in the chosen state first (`config/regional-styles.ts`). Order
  only: nothing is pre-selected, scored or stored unless the visitor presses it.

## The map data is generated

`config/us-map-data.ts` (outlines) and `config/state-geo.ts` (centers and bounds in degrees) are
written by `node scripts/generate-us-map.mjs` from `us-atlas`. Do not edit them by hand.
`us-atlas`, `topojson-client` and `d3-geo` are devDependencies (the script and one test); nothing
from them ships. The outlines are about 21 KB gzipped and load only with the picker.

## Ranking (`utils/rank-listings.ts`)

Pure and unit-tested. Points per signal are in the table at the top of that file. Two rules:

- **Attributes first.** A fishing style is defined by listing attributes from the sell flow's
  schema (`listings/config/attributes.ts`). Keywords are a fallback, read only when a listing
  carries none of the attribute keys the style names.
- **Distance.** A listing has a state, not coordinates, so its position is its state's center.
  Same state beats within 200 miles beats within 400 miles; local pickup adds only in-state.

The feed never shows the viewer's own listings, and fills with popular listings when matches run
short; `describeFeed` says so in the line under the heading.

## For Browse: what to import

| Need                                    | Import                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| State centers, in degrees               | `STATE_CENTROIDS` from `config/state-geo`                                                        |
| Miles between two points                | `distanceMiles(a, b)` from `utils/geo` (also `milesToState(position, 'TN')`)                     |
| The viewer's stored location, on server | `getViewerLocation()` from `services/viewer-preferences` → `{ state, lat, lng, shared }` or null |
| "Use My Location": ask, resolve, save   | `useLocateMe({ save: true, onFound })` from `hooks/use-locate-me`                                |
| The viewer's profile as filter facets   | `profileToFacets(preferences)` from `utils/profile-facets`                                       |
| The viewer's profile, on server         | `getViewerPreferences()` from `services/viewer-preferences`                                      |

- `getViewerLocation()` and `getViewerPreferences()` read a cookie: call them only from a route
  that is already per-request, and never cache what they return.
- `useLocateMe({ save: true })` PATCHes the location into the cookie and keeps the other picks.
  Wire `locate` to a button; show `message` in a `role="status"` line; set `aria-busy` from
  `isLocating`; call `router.refresh()` in `onFound`.
- `profileToFacets` returns `{ state, categories, brands, attributes }`. `attributes` is keyed by
  the schema's own attribute keys (`reel_type`, `rod_type`, `lure_type`, ...) with the schema's own
  option values, so it can be handed to a filter unchanged. A test fails if a style names a key or
  value the schema does not have. Brands are `listings.brand` strings: the picker offers the
  brands with the most active stock (`buildFacets`), not a separate list.

## Tests

`pnpm exec vitest run src/features/personalization src/app/api/personalization`
