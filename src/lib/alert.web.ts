import type { AlertButton } from 'react-native';

import { desktop } from '@/lib/desktop';

/**
 * `Alert.alert` for the Mac app and the browser. React Native Web leaves it as a
 * no-op, which would silently swallow every confirmation (delete, finish match…).
 * On the Mac it is a native alert; in a browser, `confirm`.
 */
async function alert(title: string, message?: string, buttons?: AlertButton[]) {
  const options = buttons?.length ? buttons : [{ text: 'OK' }];

  if (desktop) {
    // macOS lays buttons out right to left from index 0, so reverse to keep the
    // phone's reading order: Cancel on the left, the action on the right (default).
    const ordered = [...options].reverse();
    const cancelIndex = ordered.findIndex((b) => b.style === 'cancel');
    const index = await desktop.showMessage({
      title,
      message,
      buttons: ordered.map((b) => b.text ?? 'OK'),
      cancelId: cancelIndex === -1 ? 0 : cancelIndex,
      defaultId: 0,
      destructive: ordered.some((b) => b.style === 'destructive'),
    });
    ordered[index]?.onPress?.();
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;
  const cancel = options.find((b) => b.style === 'cancel');
  const actions = options.filter((b) => b !== cancel);
  if (actions.length <= 1 && !cancel) {
    window.alert(text);
    actions[0]?.onPress?.();
  } else if (window.confirm(text)) {
    actions[actions.length - 1]?.onPress?.();
  } else {
    cancel?.onPress?.();
  }
}

export const Alert = {
  alert: (title: string, message?: string, buttons?: AlertButton[]) => {
    void alert(title, message, buttons);
  },
};
