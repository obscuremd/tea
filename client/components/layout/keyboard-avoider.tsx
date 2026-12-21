import * as React from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type KeyboardAvoidingViewProps,
} from 'react-native';

/**
 * KeyboardAvoidingView that works on both platforms.
 *
 * Android draws edge-to-edge, so the window no longer shrinks for the keyboard and we need
 * `behavior="padding"` there too. But RN recomputes the padding from the *hide* event, whose
 * coordinates still include the navigation bar, so ~50pt of padding was left behind after the
 * keyboard closed. Here the padding only applies while the keyboard is actually open.
 */
export function KeyboardAvoider(props: Omit<KeyboardAvoidingViewProps, 'behavior'>) {
  const open = useKeyboardOpen();
  return (
    <KeyboardAvoidingView {...props} behavior="padding" enabled={Platform.OS === 'ios' || open} />
  );
}

function useKeyboardOpen() {
  const [open, setOpen] = React.useState(() => Keyboard.isVisible());
  React.useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}
