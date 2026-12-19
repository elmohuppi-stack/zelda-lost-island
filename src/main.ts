import { Game } from './core/Game';
import { DebugOverlay } from './debug/DebugOverlay';
import { loadCharacterAssets } from './player/characterAssets';
import { loadWorldData } from './world/worldData';

const container = document.getElementById('app');
if (!container) {
  throw new Error('Element #app fehlt in index.html');
}
const menuText = document.getElementById('menu-text');

async function boot(): Promise<void> {
  if (menuText) menuText.textContent = 'Lädt …';
  const [character, worldData] = await Promise.all([
    loadCharacterAssets(),
    loadWorldData(import.meta.env.BASE_URL),
  ]);

  const game = new Game(
    container!,
    {
      menu: document.getElementById('menu'),
      prompt: document.getElementById('prompt'),
      message: document.getElementById('message'),
    },
    character,
    worldData,
  );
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
}

boot().catch((error: unknown) => {
  console.error(error);
  if (menuText) menuText.textContent = 'Laden fehlgeschlagen (Konsole prüfen)';
});
