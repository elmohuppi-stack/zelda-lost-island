import { Game } from './core/Game';
import { DebugOverlay } from './debug/DebugOverlay';

const container = document.getElementById('app');
if (!container) {
  throw new Error('Element #app fehlt in index.html');
}

const game = new Game(container, {
  menu: document.getElementById('menu'),
  prompt: document.getElementById('prompt'),
  message: document.getElementById('message'),
});
const overlayEl = document.getElementById('debug-overlay');
const debug = overlayEl ? new DebugOverlay(overlayEl) : null;

// Debug-Overlay mit F3 ein-/ausblenden.
window.addEventListener('keydown', (event) => {
  if (event.code === 'F3' && debug) {
    event.preventDefault();
    debug.toggle();
  }
});

game.onFrame = (stats) => {
  debug?.update(stats, game.renderer.info);
};

game.start();
