import { GameKernel } from './core.js';
import { tireRegistryPlugin } from './plugins/tireRegistryPlugin.js';
import { stageWeatherPlugin } from './plugins/stageWeatherPlugin.js';
import { physicsGyroPlugin } from './plugins/physicsGyroPlugin.js';
import { tournamentScoringPlugin } from './plugins/tournamentScoringPlugin.js';
import { vfxCameraPlugin } from './plugins/vfxCameraPlugin.js';
import { hudUiPlugin } from './plugins/hudUiPlugin.js';
import { soundPlugin } from './plugins/soundPlugin.js';

function showError(err) {
  console.error(err);
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;top:12px;left:12px;right:12px;z-index:9999;background:#7f1d1d;color:#fff;padding:12px;border-radius:8px;font-size:12px;word-break:break-all;';
  box.textContent = String(err);
  document.body.appendChild(box);
}

window.addEventListener('error', (e) => showError(e.error || e.message));

try {
  const kernel = new GameKernel(document.getElementById('canvas-container'));

  kernel.registerPlugin(tireRegistryPlugin);
  kernel.registerPlugin(stageWeatherPlugin);
  kernel.registerPlugin(physicsGyroPlugin);
  kernel.registerPlugin(tournamentScoringPlugin);
  kernel.registerPlugin(vfxCameraPlugin);
  kernel.registerPlugin(hudUiPlugin);
  kernel.registerPlugin(soundPlugin);

  kernel.init();
} catch (err) {
  showError(err);
}
