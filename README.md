# Striker Add-ons

An Obsidian plugin that adds **Spawn logo** and **Keep one logo** buttons to New Tab. Each spawn adds an 80px Striker logo at a random position and diagonal direction. Keep one logo removes all but the first spawned logo in that tab. Logos bounce within the view at equal horizontal and vertical speeds, using the theme's `--color-base-100` at 10% opacity. Reduced-motion settings leave spawned logos stationary.

The plugin works alongside the Striker theme. The theme's existing watermark and bouncing logo remain independent. The button uses Obsidian's New Tab action list, which is an internal interface and may change in future versions.

## Installation

Copy this folder into your vault's `.obsidian/plugins/striker-add-ons/` directory, then enable **Striker Add-ons** in Community plugins. Keep `main.js`, `manifest.json`, and `styles.css` together.

## Development

Run `npm run check` to check JavaScript syntax. No build step is required.
