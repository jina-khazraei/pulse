import * as Notifications from 'expo-notifications';
import { router, Tabs, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Icon } from '@/components/ui';
import { t } from '@/i18n';
import '@/lib/reminders'; // registers how reminders are shown
import { useTheme } from '@/lib/theme';

/** Open the screen a reminder points to (e.g. "Lunch time" opens Add food for lunch). */
function useReminderTaps() {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url === 'string' && url !== '/') router.push(url as Href);
    };
    open(Notifications.getLastNotificationResponse());
    Notifications.clearLastNotificationResponse();
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}

export default function TabsLayout() {
  const { colors } = useTheme();
  useReminderTaps();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tab.diary'), tabBarIcon: ({ color }) => <Icon name="book.closed.fill" color={color} size={22} /> }}
      />
      <Tabs.Screen
        name="cycle"
        options={{ title: t('tab.cycle'), tabBarIcon: ({ color }) => <Icon name="drop.fill" color={color} size={22} /> }}
      />
      <Tabs.Screen
        name="workouts"
        options={{ title: t('tab.workouts'), tabBarIcon: ({ color }) => <Icon name="figure.strengthtraining.traditional" color={color} size={22} /> }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: t('tab.progress'), tabBarIcon: ({ color }) => <Icon name="chart.xyaxis.line" color={color} size={22} /> }}
      />
      <Tabs.Screen
        name="me"
        options={{ title: t('tab.me'), tabBarIcon: ({ color }) => <Icon name="person.crop.circle.fill" color={color} size={22} /> }}
      />
    </Tabs>
  );
}
