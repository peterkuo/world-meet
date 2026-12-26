# World Meet

A calm, ad-free cross-timezone meeting planner for phones, tablets, and desktops. Compare **unlimited cities** side by side (no 4-city free-tier cap), spot golden overlap hours automatically, scrub every timezone in sync, and copy clean multi-timezone meeting invites or `.ics` calendar files.

100% static, zero backend, zero ads, no sign-in required, and works offline.

## Key Features (`v001 · Beta`)

- **Unlimited cities**: Preloaded with 5 global hubs (your local timezone + Taipei, Tokyo, London, New York, San Francisco) and searchable offline across 90+ curated global cities plus your browser's full IANA timezone database.
- **Golden overlap & best compromise**: Highlights slots where every city is inside your core working hours, and automatically ranks the fairest compromise slots when cities span too many hours.
- **Synced horizontal timeline & slider**: Drag the time scrubber or tap/scrub any city's 24-hour strip to move every timezone together. Instant `+1` / `-1` day-shift indicators and DST labels powered by `Intl.DateTimeFormat`.
- **One-click invite, share link & `.ics`**: Copy a clean plain-text multi-timezone summary, share a URL fragment link (encoding only timezones, date, time, duration, clock format, and working hours — **never your meeting title**), or download an RFC 5545 `.ics` calendar invite.
- **Local persistence & JSON backup**: Your cities, home reference timezone, duration, clock format, and working hours stay strictly in your browser (`localStorage`). Export or import a JSON backup anytime inside **? → Preferences & backup**.
- **Bilingual UI (Beta)**: English and Traditional Chinese (`zh-TW`) in `v001 · Beta`, with all 18 localized directory names prepared in `tools/directory-names.json`.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/world-meet/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, meeting titles, and city lists. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, press Ctrl+S / ⌘S or choose **? → Download offline HTML** to save a standalone fixed-version HTML file that keeps working without an internet connection.

For iPhone and iPad, use Safari's Share menu → **Add to Home Screen**. For Android phones and tablets, open Chrome's menu → **Install** or **Add to Home screen**.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the local preview](http://127.0.0.1:4173/). Public directory release is handled through the single-line GH publisher workflow after local verification and commit.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
