import { common, wantConstant } from '@kit.AbilityKit';

/** OpenHarmony has no share window, so the file goes to an app that accepts it. The HarmonyOS version is in src/harmonyos. */
export function share(context: common.UIAbilityContext, uri: string, type: string, title: string): Promise<void> {
  return context.startAbility({
    action: 'ohos.want.action.sendData',
    uri: uri,
    type: type,
    flags: wantConstant.Flags.FLAG_AUTH_READ_URI_PERMISSION,
    parameters: { 'title': title }
  });
}
