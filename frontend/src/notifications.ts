import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

function parseHHMM(t: string): { hour: number; minute: number } {
  const [hh, mm] = t.split(":");
  return { hour: parseInt(hh, 10) || 0, minute: parseInt(mm, 10) || 0 };
}

export async function scheduleDailyReminder(pillName: string, time: string, pillId: string) {
  if (Platform.OS === "web") return null;
  const { hour, minute } = parseHHMM(time);
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "MediVue Reminder",
        body: `Time to take ${pillName}`,
        sound: "default",
        data: { pillId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
        hour,
        minute,
        repeats: true,
      } as any,
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelAll() {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}
