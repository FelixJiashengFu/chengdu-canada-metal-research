import { abilityAccessCtrl, bundleManager, Permissions } from '@kit.AbilityKit';
import { deviceInfo, systemDateTime } from '@kit.BasicServicesKit';
import { geoLocationManager } from '@kit.LocationKit';
import { Advice } from './Api';

interface MockMark {
  isFromMock?: boolean;
}

function granted(name: Permissions): boolean {
  const app = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_WITH_APPLICATION).appInfo;
  return abilityAccessCtrl.createAtManager().checkAccessTokenSync(app.accessTokenId, name) === abilityAccessCtrl.GrantStatus.PERMISSION_GRANTED;
}

/** Reads one position when asked. Nothing is followed, stored or read in the background. */
export class Locator {
  get precise(): boolean {
    return granted('ohos.permission.LOCATION');
  }

  get approximateOnly(): boolean {
    return !this.precise && granted('ohos.permission.APPROXIMATELY_LOCATION');
  }

  /** Returns as soon as the error is within `wanted` metres, otherwise the best position after 20 seconds. */
  async current(wanted: number): Promise<geoLocationManager.Location> {
    if (!this.precise) {
      throw new Advice('没有精确位置权限，无法核对打卡地点。');
    }
    if (!geoLocationManager.isLocationEnabled()) {
      throw new Advice('手机的定位服务没有打开，请打开后再试。');
    }
    const started = systemDateTime.getUptime(systemDateTime.TimeType.STARTUP, true);
    const best = await new Promise<geoLocationManager.Location | null>((resolve) => {
      let best: geoLocationManager.Location | null = null;
      let timer = -1;
      const listen = (found: geoLocationManager.Location): void => {
        // A cached position from before the tap says nothing about where the person is now.
        if (found.timeSinceBoot < started || !(found.accuracy > 0)) {
          return;
        }
        if (!best || found.accuracy < best.accuracy) {
          best = found;
        }
        if (found.accuracy <= wanted) {
          finish();
        }
      };
      const finish = (): void => {
        clearTimeout(timer);
        resolve(best);
        try {
          geoLocationManager.off('locationChange', listen);
        } catch (_) {
          // The person has switched the location service off in the meantime.
        }
      };
      const request: geoLocationManager.ContinuousLocationRequest = {
        interval: 1, locationScenario: geoLocationManager.UserActivityScenario.NAVIGATION
      };
      geoLocationManager.on('locationChange', request, listen);
      timer = setTimeout(finish, 20_000);
    });
    if (!best) {
      throw new Advice('定位超时。请到信号较好的位置，再点一次。');
    }
    // Apps may read this mark since HarmonyOS 26. Older phones do not tell.
    if (deviceInfo.sdkApiVersion >= 26 && (best as MockMark).isFromMock) {
      throw new Advice('检测到模拟位置，不能打卡。请关闭虚拟定位应用后再试。');
    }
    return best;
  }
}
