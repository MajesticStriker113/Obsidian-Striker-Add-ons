# Striker Add-ons

**Collisions → Random collision colors** changes a logo's color on edge or logo impacts. It defaults to off.

The eye button in the spawn cluster hides or restores New Tab actions and the mobile navbar. The cluster stays available in either mode.

The **Physics** settings include a master switch. Disabling physics keeps basic DVD-style bouncing and greys out the advanced physics controls. **Interaction → Tap to bump** works independently. In DVD mode, each tap gives the logo a random direction and speed. With physics enabled, taps launch it upward.

Use **Minimum bump speed** and **Maximum bump speed** in Interaction to choose the launch range in pixels per second.

Enable **Logo collisions** in plugin settings to make spawned logos bounce off each other. Collisions can increase lag when many logos are visible.

Collision settings are independent of **Enable physics** and also work in DVD mode.

Enable **Logo gravity** to pull spawned logos downward. They bounce off the bottom and gradually lose vertical bounce height.

**Gravity strength** adjusts downward acceleration from 0% to 300% of the default. **Edge friction** adjusts how much speed is lost along an edge on impact, from 0% to 100%.

Enable **Logo rotation** to let spawned logos spin and tip on edge impacts.

With gravity and rotation enabled, the logo's area-weighted center of mass drives tipping around its support point on the floor.

Enable **SVG-shaped collisions** to use the visible logo paths for edge contacts and, when **Logo collisions** is enabled, contacts between logos. This mode uses more CPU than rectangular collisions.

## Spawn amounts

In **Settings → Striker Add-ons**, use **Add amount** to create a button. Edit, remove, or reorder amounts using the controls beside each entry. Values over 100 can cause lag. Amounts must be positive whole numbers within JavaScript's safe integer range. The Keep one logo button cancels pending spawns and retains one logo.

An Obsidian plugin that adds **Spawn logo** and **Keep one logo** buttons to New Tab. Each spawn adds an 80px Striker logo at a random position and diagonal direction. Keep one logo removes all but the first spawned logo in that tab. Logos bounce within the view at equal horizontal and vertical speeds, using the theme's `--color-base-100` at 10% opacity. Reduced-motion settings leave spawned logos stationary.

The Striker theme is required. The plugin replaces the theme's bouncing logo with a managed logo so it participates in collisions and physics. The watermark remains visible. The button uses Obsidian's New Tab view, which is an internal interface and may change in future versions.

## Installation

Copy this folder into your vault's `.obsidian/plugins/striker-add-ons/` directory, then enable **Striker Add-ons** in Community plugins. Keep `main.js`, `manifest.json`, and `styles.css` together.

## Development

Run `npm run check` to check JavaScript syntax. No build step is required.

## Copyable inline code

Wrap text in two backticks on each side, as in ```` ``copy this text`` ````.
Click or tap the rendered text to copy it. Its background turns green for one second after a successful copy. This works in Reading view and Live Preview. Move the cursor into the span in Live Preview to edit its Markdown.
