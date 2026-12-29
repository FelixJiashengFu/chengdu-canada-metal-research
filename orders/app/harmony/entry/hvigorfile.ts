import { getNode } from '@ohos/hvigor';
import { hapTasks, OhosAppContext, OhosHapContext, OhosPluginId } from '@ohos/hvigor-ohos-plugin';
import * as fs from 'fs';
import * as path from 'path';

// The legal texts and the web bridge are the same files the Android app uses.
const shared = path.resolve(__dirname, '../..');
const raw = path.resolve(__dirname, 'src/main/resources/rawfile');
fs.cpSync(path.join(shared, 'legal'), raw, { recursive: true });
fs.copyFileSync(path.join(shared, 'android/app/src/main/assets/bridge.js'), path.join(raw, 'bridge.js'));

// The store wants "phone" in module.json5, but the public SDK knows phones only as "default".
getNode(__filename).afterNodeEvaluate(node => {
  const app = node.getParentNode().getContext(OhosPluginId.OHOS_APP_PLUGIN) as OhosAppContext;
  if (app.getCurrentProduct().getProductName() === 'default') {
    const hap = node.getContext(OhosPluginId.OHOS_HAP_PLUGIN) as OhosHapContext;
    const options = hap.getModuleJsonOpt();
    options.module.deviceTypes = ['default', 'tablet'];
    hap.setModuleJsonOpt(options);
  }
});

export default { system: hapTasks, plugins: [] };
