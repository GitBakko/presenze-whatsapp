# Design: ePartner HR

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal.
- Shape of the first page: app screen, presence ledger and agenda-first workbench.
- Theme: brand (vibe: "editorial, precise, quiet, operational").
- Axes: light paper/grotesk-sans/cool teal · posture: Restrained.

## Tokens
`src/app/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(98.164% 0.0017 247.84);
  --color-paper-2: oklch(96.667% 0.0017 247.84);
  --color-paper-3: oklch(94.864% 0.0017 247.84);
  --color-ink: oklch(22.369% 0.0049 219.69);
  --color-ink-2: oklch(39.466% 0.0128 219.80);
  --color-muted: oklch(56.872% 0.0129 217.62);
  --color-rule: oklch(82.670% 0.0108 219.61);
  --color-accent: oklch(35.141% 0.0649 221.99);
  --color-accent-ink: oklch(100% 0 0);
  --color-focus: oklch(43.662% 0.0805 221.66);
  --font-display: "Manrope", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Manrope", ui-sans-serif, system-ui, sans-serif;
  --font-outlier: var(--font-body);
  --radius-card: 8px;
  --radius-pill: 999px;
  --rule-hair: 1px;
  --shadow-card: none;
}
```
The app spacing scale, fixed type scale, easings and durations live in `src/app/tokens.css`.

## Controls
- Primary: teal fill · 8px radius · 44px hit target, compact 36px control height.
- Secondary: hairline outline or typographic · same radius and hit target.
- Figures: tabular numerals; labels and table heads in sentence case, untracked.
- Surfaces: whitespace and hairlines first, tinted wells second, cards only for independent content.

## Motion
- Character: still; state changes only, no entrance choreography; reduced motion ends transitions immediately.

## Exports
`src/app/tokens.css` and `src/app/base.css` in this project. Tailwind 4 static theme tokens are included.
