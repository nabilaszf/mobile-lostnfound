import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { useAppTheme } from '../constants/theme';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const { colors, typography } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const opacity = useRef(new Animated.Value(0)).current;

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() =>
      setToast(null)
    );
  }, [opacity]);

  const showToast = useCallback(
    (message, variant = 'success', durationMs = 2800) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ message, variant });
      Animated.timing(opacity, { toValue: 1, duration: 170, useNativeDriver: true }).start();
      timerRef.current = setTimeout(hideToast, durationMs);
    },
    [hideToast, opacity]
  );

  const isError = toast?.variant === 'error';
  const IconComp = isError ? AlertCircle : toast?.variant === 'info' ? Info : CheckCircle2;

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      <View style={{ flex: 1 }}>
        {children}
        {toast ? (
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[
              styles.wrapper,
              { opacity, bottom: Math.max(insets.bottom + 76, 88) },
            ]}
          >
            <View
              style={[
                styles.pill,
                {
                  backgroundColor: colors.primaryBg,
                  borderColor: colors.borderInteractive,
                },
              ]}
            >
              <IconComp size={18} color={colors.primaryText} style={{ marginRight: 8 }} />
              <Text style={[typography.label, { color: colors.primaryText, flex: 1 }]}>
                {toast.message}
              </Text>
              <TouchableOpacity
                onPress={hideToast}
                accessibilityRole="button"
                accessibilityLabel="Tutup notifikasi"
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <X size={18} color={colors.primaryText} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 16, right: 16, zIndex: 999 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
});
