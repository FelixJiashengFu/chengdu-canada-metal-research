import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';

/** Reads a text the build copied into the app. */
export function rawText(context: common.Context, name: string): string {
  return util.TextDecoder.create('utf-8').decodeToString(context.resourceManager.getRawFileContentSync(name));
}
