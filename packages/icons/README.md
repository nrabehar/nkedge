# @nkedge/icons

NkEdge's own icon set for the chart and the drawing tools. Framework-free data: every icon is a list of SVG nodes drawn on a 24×24 grid, stroked with `currentColor`.

```ts
import { icons, ICON_STYLE } from '@nkedge/icons';
```

- `icons[name]` is an array of nodes (`['path', { d }]` or `['circle', { cx, cy, r, filled? }]`).
- `ICON_STYLE` holds the shared `viewBox`, stroke width and line caps, so every renderer draws the same icon.

Licensed under the MIT License (see `LICENSE`).
