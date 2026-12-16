import { useEffect, useState } from 'react';
import { ActionSheetIOS, Alert, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { isRTL, t } from '@/i18n';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';

// iPhone has a built-in text prompt and action sheet; Android has neither.
// These helpers use the iPhone ones there and a matching Pulse-styled sheet on
// Android, rendered by <DialogHost /> in the root layout.

type TextRequest = {
  kind: 'text';
  title: string;
  message?: string;
  defaultValue?: string;
  resolve: (value: string | null) => void;
};
type ActionRequest = {
  kind: 'actions';
  title: string;
  options: { label: string; destructive?: boolean }[];
  resolve: (index: number | null) => void;
};
type Request = TextRequest | ActionRequest;

let show: ((r: Request) => void) | null = null;

/** Ask for a line of text. Resolves to the text, or null if cancelled. */
export function askText(opts: { title: string; message?: string; defaultValue?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        opts.title,
        opts.message,
        [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
          { text: t('common.save'), isPreferred: true, onPress: (v?: string) => resolve(v ?? '') },
        ],
        'plain-text',
        opts.defaultValue,
      );
    } else if (show) show({ kind: 'text', ...opts, resolve });
    else resolve(null);
  });
}

/** Let the user pick one action. Resolves to its index, or null if cancelled. */
export function chooseAction(opts: {
  title: string;
  options: { label: string; destructive?: boolean }[];
}): Promise<number | null> {
  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      const labels = [...opts.options.map((o) => o.label), t('common.cancel')];
      const destructive = opts.options.findIndex((o) => o.destructive);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: opts.title,
          options: labels,
          cancelButtonIndex: labels.length - 1,
          destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
        },
        (i) => resolve(i < opts.options.length ? i : null),
      );
    } else if (show) show({ kind: 'actions', ...opts, resolve });
    else resolve(null);
  });
}

/** Renders the Android versions. Mount once, inside the theme and language providers. */
export function DialogHost() {
  const { colors, type, dark } = useTheme();
  const styles = useStyles();
  const [req, setReq] = useState<Request | null>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    show = (r) => {
      setText(r.kind === 'text' ? (r.defaultValue ?? '') : '');
      setReq(r);
    };
    return () => {
      show = null;
    };
  }, []);

  const close = (value: string | number | null) => {
    if (req?.kind === 'text') req.resolve(typeof value === 'string' ? value : null);
    if (req?.kind === 'actions') req.resolve(typeof value === 'number' ? value : null);
    setReq(null);
  };

  // A Modal is its own window, so it needs the reading direction set again
  const direction = isRTL() ? 'rtl' : 'ltr';

  return (
    <Modal
      visible={!!req}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => close(null)}
    >
      <Pressable style={[styles.backdrop, { direction }]} onPress={() => close(null)}>
        {req?.kind === 'text' ? (
          <Pressable style={styles.dialog} onPress={() => {}}>
            <Text style={type.h3}>{req.title}</Text>
            {req.message ? <Text style={type.body}>{req.message}</Text> : null}
            <TextInput
              value={text}
              onChangeText={setText}
              autoFocus
              selectTextOnFocus
              keyboardAppearance={dark ? 'dark' : 'light'}
              placeholderTextColor={colors.faint}
              onSubmitEditing={() => close(text)}
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
            />
            <View style={styles.buttons}>
              <Pressable onPress={() => close(null)} hitSlop={8} style={styles.textButton}>
                <Text style={[styles.textButtonLabel, { color: colors.muted }]}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable onPress={() => close(text)} hitSlop={8} style={styles.textButton}>
                <Text style={[styles.textButtonLabel, { color: colors.accent }]}>{t('common.save')}</Text>
              </Pressable>
            </View>
          </Pressable>
        ) : req?.kind === 'actions' ? (
          <View style={styles.sheetWrap}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={[type.small, styles.sheetTitle]}>{req.title}</Text>
              {req.options.map((o, i) => (
                <Pressable
                  key={o.label}
                  onPress={() => close(i)}
                  android_ripple={{ color: colors.line }}
                  style={styles.sheetRow}
                >
                  <Text style={[type.body, { color: o.destructive ? colors.danger : colors.text, fontWeight: '600' }]}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </Pressable>
            <Pressable onPress={() => close(null)} style={[styles.sheet, styles.sheetRow, { alignItems: 'center' }]}>
              <Text style={[type.body, { color: colors.accent, fontWeight: '700' }]}>{t('common.cancel')}</Text>
            </Pressable>
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: space.xl },
  dialog: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, gap: space.md },
  input: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    fontSize: 16,
    color: colors.text,
  },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.lg },
  textButton: { paddingVertical: space.sm, paddingHorizontal: space.xs },
  textButtonLabel: { fontSize: 15, fontWeight: '700' },
  sheetWrap: { position: 'absolute', start: space.md, end: space.md, bottom: space.xl, gap: space.sm },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  sheetTitle: { textAlign: 'center', paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  sheetRow: {
    paddingVertical: 16,
    paddingHorizontal: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
}));
