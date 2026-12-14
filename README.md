# Wing It

A plane upgrade and distance game for the web browser.
It uses only HTML, CSS and JavaScript with the canvas.
All graphics are drawn with code. All sounds are made with the Web Audio API.

## How to start

Open `index.html` in a web browser. No server and no install are needed.

## How to play

1. Tap **PLAY**, then **FLY!**. The plane launches from the ramp.
2. Hold the mouse button, the space bar, or a finger on the screen to tilt up.
3. Let go to tilt down.
4. Climbing too steeply makes the plane slow. Diving makes it fast. Smooth waves go farthest.
5. The engine works until the fuel is empty. Then the plane glides.
6. The flight ends when the plane touches the water.
7. Use your coins to buy upgrades: **Power**, **Plane** and **Income**.
8. Reach the island **Palm Haven** at 5,000 m to complete Level 1.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page, the screens and the script order |
| `style.css` | The look of the buttons, cards and screens |
| `js/levels.js` | Level data (Ocean, Desert, Space) |
| `js/save.js` | Saves progress in the browser (localStorage) |
| `js/upgrades.js` | Upgrade prices and plane stats |
| `js/physics.js` | Flight physics |
| `js/audio.js` | Sounds made with the Web Audio API |
| `js/render.js` | Draws the world, the plane and the card pictures |
| `js/ui.js` | The HTML screens, cards and HUD |
| `js/game.js` | Game loop, input, camera and game flow |

## How to add a level

1. Open `js/levels.js`.
2. Find the level object (for example `desert`).
3. Set `finishDistance`, `physics` and the `theme` colors.
4. Remove `comingSoon: true`.
5. If the level needs new decorations, add drawing code in `js/render.js`.
