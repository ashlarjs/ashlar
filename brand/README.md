# AshlarJS mark

A narrow A split down the middle into two halves with a hairline gap between them. The left half is solid and the right half is translucent: one page, rendered on the server and then hydrated in the browser. The halves meet at the apex as a single letter.

## Files

| File | Use |
| --- | --- |
| `logo-mark.svg` | The mark. Inherits CSS `color` through `currentColor`; the right half is 42% opacity. |
| `logo-mark-mono.svg` | Single-tone version, both halves solid, for print, embossing and one-color contexts. |
| `favicon.svg` | Rounded tile for favicons and app icons. Inverts with `prefers-color-scheme`. |

## Usage

- Monochrome only: near-black `#0a0a0b` on light, near-white `#f4f4f5` on dark. Color belongs to imagery, not the mark.
- Lockup: the mark at the cap height of the wordmark plus about 15%, a gap of 0.4× the mark size, then "AshlarJS" in Onest 600 with -0.02em tracking.
- At 16 px the hairline gap closes up and the mark reads as a two-tone A, which is intended.
- Clear space: one quarter of the mark's height on every side.
