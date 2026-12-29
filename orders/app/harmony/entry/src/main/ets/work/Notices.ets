import { wantAgent, WantAgent } from '@kit.AbilityKit';
import { notificationManager } from '@kit.NotificationKit';
import { BUNDLE } from '../Config';

/** The part of a launch request that names the page to open. */
export const OPEN = 'open';

export interface Kind {
  id: number;
  target: string;
}
export const ENQUIRIES: Kind = { id: 1, target: 'orders' };
export const FOLLOW_UPS: Kind = { id: 2, target: 'deals/due' };
export const SIGN_IN: Kind = { id: 3, target: '' };

/** Notifications carry counts only. A locked screen must not show who the customers are. */
export async function notify(kind: Kind, title: string, text: string): Promise<void> {
  if (!notificationManager.isNotificationEnabledSync()) {
    return;
  }
  const page: Record<string, Object> = {};
  page[OPEN] = kind.target;
  const open: WantAgent = await wantAgent.getWantAgent({
    wants: [{ bundleName: BUNDLE, abilityName: 'EntryAbility', parameters: page }],
    actionType: wantAgent.OperationType.START_ABILITY,
    requestCode: kind.id,
    actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
  });
  await notificationManager.publish({
    id: kind.id,
    notificationSlotType: notificationManager.SlotType.SERVICE_INFORMATION,
    content: {
      notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
      normal: { title: title, text: text }
    },
    wantAgent: open,
    tapDismissed: true
  });
}
