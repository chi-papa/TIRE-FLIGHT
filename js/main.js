import { GameKernel } from './core.js';
import { stageWeatherPlugin } from './plugins/stageWeatherPlugin.js';
import { tireRegistryPlugin } from './plugins/tireRegistryPlugin.js';
import { physicsGyroPlugin } from './plugins/physicsGyroPlugin.js';
import { tournamentScoringPlugin } from './plugins/tournamentScoringPlugin.js';
import { vfxCameraPlugin } from './plugins/vfxCameraPlugin.js';
import { hudUiPlugin } from './plugins/hudUiPlugin.js';
import { soundPlugin } from './plugins/soundPlugin.js';

// ...既存プラグインの登録の後に追加
kernel.registerPlugin(soundPlugin);


const kernel = new GameKernel(document.getElementById('canvas-container'));

kernel.registerPlugin(stageWeatherPlugin);
kernel.registerPlugin(tireRegistryPlugin);
kernel.registerPlugin(physicsGyroPlugin);
kernel.registerPlugin(tournamentScoringPlugin);
kernel.registerPlugin(vfxCameraPlugin);
kernel.registerPlugin(hudUiPlugin);

kernel.init();
