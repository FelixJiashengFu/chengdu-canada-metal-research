import { getNode } from '@ohos/hvigor';
import { hapTasks, OhosAppContext, OhosHapContext, OhosPluginId } from '@ohos/hvigor-ohos-plugin';
import * as fs from 'fs';
import * as path from 'path';

// The legal texts and the web bridge are the same files the Android app uses.
const shared = path.resolve(__dirname, '../..');
const raw = path.resolve(__dirname, 'src/main/resources/rawfile');
fs.cpSync(path.join(shared, 'legal'), raw, { recursive: true });
fs.copyFileSync(path.join(shared, 'android/app/src/main/assets/bridge.js'), path.join(raw, 'bridge.js'));

// The compiler does not notice when one of them is missing or too old. The app would fail on the phone.
const lacking = ['privacy.md', 'terms.md', 'collected.md', 'shared.md'].filter(name => !fs.existsSync(path.join(shared, 'legal', name)));
if (!fs.readFileSync(path.join(raw, 'bridge.js'), 'utf8').includes('window.LishengApp')) {
  lacking.push('window.LishengApp in bridge.js');
}

getNode(__filename).afterNodeEvaluate(node => {
  const app = node.getParentNode().getContext(OhosPluginId.OHOS_APP_PLUGIN) as OhosAppContext;
  const forPhones = app.getCurrentProduct().getProductName() !== 'default';
  if (lacking.length) {
    const problem = `Not fit for phones, the shared files lack ${lacking.join(', ')}`;
    if (forPhones) {
      throw new Error(problem);
    }
    console.warn(problem);
  }
  // The store wants "phone" in module.json5, but the public SDK knows phones only as "default".
  if (!forPhones) {
    const hap = node.getContext(OhosPluginId.OHOS_HAP_PLUGIN) as OhosHapContext;
    const options = hap.getModuleJsonOpt();
    options.module.deviceTypes = ['default', 'tablet'];
    hap.setModuleJsonOpt(options);
  }
});

export default { system: hapTasks, plugins: [] };
