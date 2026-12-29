import { ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { AppModel } from './AppModel';
import { OPEN } from './work/Notices';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want): void {
    // The web pages are light only, so the whole app stays light.
    this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT);
    AppModel.current = new AppModel(this.context);
    this.follow(want);
  }

  onNewWant(want: Want): void {
    this.follow(want);
  }

  /** A notification says which page it is about. */
  private follow(want: Want): void {
    const target = want.parameters?.[OPEN];
    if (typeof target === 'string') {
      AppModel.current.follow(target);
    }
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    stage.loadContent('ui/Root');
  }

  onForeground(): void {
    AppModel.current.shown(true);
  }

  onBackground(): void {
    AppModel.current.shown(false);
  }
}
