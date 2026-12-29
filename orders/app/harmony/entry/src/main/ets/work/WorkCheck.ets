import { preferences } from '@kit.ArkData';
import { workScheduler, WorkSchedulerExtensionAbility } from '@kit.BackgroundTasksKit';
import { BUNDLE, CONSENT } from '../Config';
import { Api, ApiError } from '../data/Api';
import { chengdu } from '../data/Attendance';
import { Store, STORE } from '../data/Store';
import { ENQUIRIES, FOLLOW_UPS, notify, SIGN_IN } from './Notices';

interface Due {
  n: number;
  mine: number;
}
interface Overview {
  fresh: number;
  due: Due;
}
interface Enquiry {
  seq: number;
}
interface Enquiries {
  orders: Enquiry[];
}

/**
 * Asks the server for counts. The system allows this every two hours at most, and less often for an app that is
 * rarely opened. Faster notices need Huawei's push service.
 */
export default class WorkCheck extends WorkSchedulerExtensionAbility {
  onWorkStart(): void {
    this.check();
  }

  private async check(): Promise<void> {
    const context = this.context.getApplicationContext();
    // The app writes its choices from another process, so an earlier copy may be out of date.
    preferences.removePreferencesFromCacheSync(context, STORE);
    const store = new Store(context);
    const person = store.person;
    // After a new privacy policy nothing is sent until the person has agreed again.
    if (store.consent < CONSENT || !store.workNotices || !person || person.attendanceOnly) {
      return;
    }
    // What was announced goes into a file of its own, because two processes must not write the same one.
    const told = preferences.getPreferencesSync(context, { name: 'check' });
    Api.session = store.session;
    let now: Overview;
    let newest = 0;
    try {
      if (!Api.session) {
        throw new ApiError('sign_in');
      }
      // The newest open enquiry tells whether one arrived. The count alone stays the same when another was handled.
      newest = (await Api.call<Enquiries>('list', { 'state': 'new' })).orders[0]?.seq ?? 0;
      now = await Api.call<Overview>('overview');
    } catch (error) {
      if ((error as ApiError).reason === 'sign_in' && told.getSync('expired', 0) !== store.signedInAt) {
        await notify(SIGN_IN, '登录已过期', '重新登录后才能继续收到询价和跟进提醒。');
        told.putSync('expired', store.signedInAt);
        await told.flush();
      }
      return;
    }
    const same = told.getSync('person', 0) === person.id;
    const seen = same ? told.getSync('enquiry', 0) as number : 0;
    if (newest > seen) {
      await notify(ENQUIRIES, '有新的询价', `待处理询价 ${now.fresh} 条，点开查看。`);
    }
    const clock = chengdu(Date.now());
    const today = clock.slice(0, 10);
    const hour = Number(clock.slice(11, 13));
    let reminded = same ? told.getSync('reminded', '') as string : '';
    if (hour >= 9 && hour <= 20 && reminded !== today && now.due.n > 0) {
      await notify(FOLLOW_UPS, `今天要跟进 ${now.due.n} 项`, `其中您负责 ${now.due.mine} 项，包含已逾期的。`);
      reminded = today;
    }
    told.putSync('person', person.id);
    told.putSync('enquiry', Math.max(newest, seen));
    told.putSync('reminded', reminded);
    await told.flush();
  }
}

/** Fails when the system refuses the task. */
export function scheduleCheck(on: boolean): void {
  const work: workScheduler.WorkInfo = {
    workId: 1,
    bundleName: BUNDLE,
    abilityName: 'WorkCheck',
    networkType: workScheduler.NetworkType.NETWORK_TYPE_ANY,
    isRepeat: true,
    repeatCycleTime: 2 * 3_600_000,
    isPersisted: true
  };
  try {
    workScheduler.stopWork(work, true);
  } catch (_) {
    // It was not running.
  }
  if (on) {
    workScheduler.startWork(work);
  }
}
