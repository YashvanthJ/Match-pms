import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/src/theme';

type ToastType = 'success' | 'error' | 'info';
type ToastCtx = { show: (message: string, type?: ToastType) => void };

const Ctx = createContext<ToastCtx>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<{ message: string; type: ToastType } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<any>(null);

  const show = useCallback(
    (message: string, type: ToastType = 'info') => {
      setMsg({ message, type });
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
          setMsg(null);
        });
      }, 2200);
    },
    [opacity],
  );

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      {msg ? (
        <Animated.View style={[styles.toast, { opacity }]} pointerEvents="none" testID="toast">
          <View
            style={[
              styles.pill,
              msg.type === 'success' && { backgroundColor: colors.success },
              msg.type === 'error' && { backgroundColor: colors.error },
              msg.type === 'info' && { backgroundColor: colors.surfaceInverse },
            ]}
          >
            <Text style={styles.text}>{msg.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  pill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    maxWidth: '90%',
  },
  text: { color: '#FFF', fontWeight: '600', fontSize: 13 },
});
