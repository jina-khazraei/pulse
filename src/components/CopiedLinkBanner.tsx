import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import { t } from '@/i18n';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { Icon } from './ui';

// "Not now" hides the banner until Pulse next comes back to the front, which is
// when a new link from TikTok or Instagram is likely to be waiting.
let dismissed = false;

/**
 * Notices copied text without reading it. iOS lets apps check *whether*
 * something was copied without asking; reading it needs the user's tap, which
 * the system Paste button provides with no "Allow Paste?" prompt.
 */
function useCopiedSomething() {
  const [hasCopy, setHasCopy] = useState(false);
  const [hidden, setHidden] = useState(dismissed);

  const check = useCallback(async () => {
    try {
      // Link detection is iPhone-only; Android checks for any copied text
      const url = Platform.OS === 'ios' ? await Clipboard.hasUrlAsync().catch(() => false) : false;
      setHasCopy(url || (await Clipboard.hasStringAsync()));
    } catch {
      setHasCopy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      check();
    }, [check]),
  );

  useEffect(() => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (last !== 'active' && next === 'active') {
        dismissed = false;
        setHidden(false);
        check();
      }
      last = next;
    });
    return () => sub.remove();
  }, [check]);

  const dismiss = useCallback(() => {
    dismissed = true;
    setHidden(true);
  }, []);

  return { visible: hasCopy && !hidden, dismiss };
}

/** Pastes the clipboard text with one tap: the system Paste button, or a fallback. */
export function PasteButton({ onPaste, compact }: { onPaste: (text: string) => void; compact?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (Clipboard.isPasteButtonAvailable) {
    return (
      <Clipboard.ClipboardPasteButton
        onPress={(data) => {
          if (data.type === 'text') onPaste(data.text);
        }}
        acceptedContentTypes={['url', 'plain-text']}
        backgroundColor={colors.accentFill}
        foregroundColor={colors.onAccent}
        cornerStyle="capsule"
        displayMode={compact ? 'iconOnly' : 'iconAndLabel'}
        style={compact ? { width: 44, height: 44 } : { width: 104, height: 38 }}
      />
    );
  }
  return (
    <Pressable
      onPress={async () => onPaste(await Clipboard.getStringAsync())}
      accessibilityRole="button"
      accessibilityLabel={t('wk.paste')}
      style={({ pressed }) => [styles.fallback, compact && { width: 44, paddingHorizontal: 0 }, pressed && { opacity: 0.7 }]}
    >
      <Icon name="doc.on.clipboard" size={15} color={colors.onAccent} />
      {compact ? null : <Text style={styles.fallbackText}>{t('wk.paste')}</Text>}
    </Pressable>
  );
}

/** "Copied a video link?" banner at the top of Workouts. */
export function CopiedLinkBanner({ onPaste }: { onPaste: (text: string) => void }) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { visible, dismiss } = useCopiedSomething();
  if (!visible) return null;
  return (
    <View style={styles.banner}>
      <View style={styles.icon}>
        <Icon name="link" size={16} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.h3}>{t('wk.copiedTitle')}</Text>
        <Text style={type.small}>{t('wk.copiedBody')}</Text>
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <PasteButton
          onPaste={(text) => {
            dismiss();
            onPaste(text);
          }}
        />
        <Pressable onPress={dismiss} hitSlop={8}>
          <Text style={[type.small, { fontWeight: '600' }]}>{t('wk.notNow')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: space.md,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    height: 38,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    backgroundColor: colors.accentFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fallbackText: { color: colors.onAccent, fontWeight: '700', fontSize: 14 },
}));
