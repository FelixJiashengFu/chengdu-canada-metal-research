import { common } from '@kit.AbilityKit';
import { systemShare } from '@kit.ShareKit';

/** Opens the share window of the phone. ShareKit is only in Huawei's own SDK. */
export function share(context: common.UIAbilityContext, uri: string, type: string, title: string): Promise<void> {
  return new systemShare.ShareController(new systemShare.SharedData({ utd: type, uri: uri, title: title })).show(context, {});
}
