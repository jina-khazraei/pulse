import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { num, t } from '@/i18n';
import { stepsToKm, type DayBurn } from '@/lib/nutrition';
import { installHealthConnect, openHealthConnect } from '@/lib/healthConnect';
import type { StepAccess } from '@/lib/steps';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { Card, Icon } from './ui';

type Props = {
  access: StepAccess;
  steps: number | null;
  goal: number;
  heightCm: number;
  burn: DayBurn;
  /** Ask for step access again (Android: Health Connect permission) */
  onAskAgain?: () => void;
};

export function StepsCard({ access, steps, goal, heightCm, burn, onAskAgain }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const pct = steps ? Math.min(steps / goal, 1) : 0;
  const km = steps ? Math.round(stepsToKm(steps, heightCm) * 10) / 10 : 0;

  let calorieLine = '';
  if (steps !== null) {
    if (steps <= burn.baseline) {
      calorieLine = t('steps.startAfter', { n: burn.baseline });
    } else if (burn.loggedWalks > 0 && burn.stepsExtra === 0) {
      calorieLine = t('steps.coveredByWalk');
    } else {
      calorieLine = t('steps.added', { n: burn.stepsExtra });
    }
  }

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="figure.walk" color={colors.mint} size={18} />
          <Text style={type.h3}>{t('steps.title')}</Text>
        </View>
        {access === 'granted' ? (
          <Text style={[type.body, type.number]}>
            <Text style={{ fontWeight: '700' }}>{steps === null ? '—' : num(steps)}</Text>
            <Text style={type.small}>{t('steps.of', { n: goal })}</Text>
          </Text>
        ) : null}
      </View>

      {access === 'granted' ? (
        <>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct * 100}%` }]} />
            {/* Marker where steps start earning calories */}
            <View style={[styles.marker, { start: `${Math.min(burn.baseline / goal, 1) * 100}%` }]} />
          </View>
          {steps !== null ? (
            <View style={{ gap: 2 }}>
              <Text style={[type.body, { color: colors.mint, fontWeight: '600' }]}>{calorieLine}</Text>
              <Text style={type.small}>
                {t('steps.about', { km: num(km, 1) })}
                {steps >= goal ? t('steps.goalReached') : ''}
              </Text>
            </View>
          ) : (
            <Text style={type.small}>{t('steps.noData')}</Text>
          )}
          {Platform.OS === 'android' && steps === 0 ? (
            <Pressable onPress={openHealthConnect}>
              <Text style={[type.small, { color: colors.accent }]}>{t('steps.hcZero')}</Text>
            </Pressable>
          ) : null}
        </>
      ) : access === 'denied' && Platform.OS === 'android' ? (
        <View style={{ gap: space.sm }}>
          <Pressable onPress={onAskAgain}>
            <Text style={[type.small, { color: colors.accent }]}>{t('steps.hcDenied')}</Text>
          </Pressable>
          <Pressable onPress={openHealthConnect}>
            <Text style={type.small}>{t('steps.hcOpen')}</Text>
          </Pressable>
        </View>
      ) : access === 'denied' ? (
        <Pressable onPress={() => Linking.openSettings()}>
          <Text style={[type.small, { color: colors.accent }]}>{t('steps.denied')}</Text>
        </Pressable>
      ) : access === 'needsHealthConnect' || access === 'needsUpdate' ? (
        <View style={{ gap: space.sm }}>
          <Text style={type.small}>{access === 'needsUpdate' ? t('steps.hcUpdate') : t('steps.hcInstall')}</Text>
          <Pressable onPress={installHealthConnect}>
            <Text style={[type.small, { color: colors.accent, fontWeight: '600' }]}>{t('steps.hcGet')}</Text>
          </Pressable>
          <Pressable onPress={onAskAgain}>
            <Text style={type.small}>{t('steps.hcDone')}</Text>
          </Pressable>
        </View>
      ) : access === 'unavailable' ? (
        <Text style={type.small}>{t('steps.unavailable')}</Text>
      ) : (
        <Text style={type.small}>{t('steps.checking')}</Text>
      )}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.mintSoft, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.carbs },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 2, marginStart: -1, backgroundColor: colors.mint, opacity: 0.6 },
}));
