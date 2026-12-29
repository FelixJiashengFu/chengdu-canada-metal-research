import { hapTasks } from '@ohos/hvigor-ohos-plugin';
import * as fs from 'fs';
import * as path from 'path';

// The legal texts and the web bridge are the same files the Android app uses.
const shared = path.resolve(__dirname, '../..');
const raw = path.resolve(__dirname, 'src/main/resources/rawfile');
fs.mkdirSync(raw, { recursive: true });
for (const file of ['legal/privacy.md', 'legal/terms.md', 'android/app/src/main/assets/bridge.js']) {
  fs.copyFileSync(path.join(shared, file), path.join(raw, path.basename(file)));
}

export default { system: hapTasks, plugins: [] };
