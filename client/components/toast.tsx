import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/haptics';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import * as React from 'react';
import { Platform, View } from 'react-native';
import { EASE } from '@/lib/theme';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Toast = { title: string; description?: string; variant?: 'success' | 'error' };

const ToastContext = React.createContext<(t: Toast) => void>(() => {});

const SHADOW = Platform.select({
  web: { boxShadow: '0 16px 40px rgba(0,0,0,0.55)' } as object,
  default: {
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
});

/** Quiet notice that fades in at the top, e.g. "Posted · Your post is now live" (s17). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = React.useState<(Toast & { id: number }) | null>(null);
  const insets = useSafeAreaInsets();

  const show = React.useCallback((t: Toast) => {
    const id = Date.now();
    if (t.variant === 'error') haptics.error();
    setToast({ ...t, id });
    setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), 3000);
  }, []);

  const error = toast?.variant === 'error';
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeIn.duration(280).easing(EASE)}
          exiting={FadeOut.duration(200)}
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: insets.top + 8,
            left: 16,
            right: 16,
            alignItems: 'center',
          }}>
          <View
            style={SHADOW}
            className="max-w-full flex-row items-center gap-3 rounded-2xl border border-input bg-popover px-4 py-3">
            <Icon
              as={error ? CircleAlert : CircleCheck}
              size={18}
              strokeWidth={1.5}
              className={error ? 'text-destructive' : 'text-success'}
            />
            <View className="shrink">
              <Text className="text-[15px] font-medium" numberOfLines={1}>
                {toast.title}
              </Text>
              {toast.description ? (
                <Text className="text-[14px] text-muted-foreground" numberOfLines={2}>
                  {toast.description}
                </Text>
              ) : null}
            </View>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => React.useContext(ToastContext);
