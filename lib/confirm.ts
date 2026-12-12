import { Alert, Platform } from 'react-native';

type ConfirmOptions = {
  confirmLabel?: string;
  message: string;
  title: string;
};

/** Asks the user to confirm a destructive action. Works on iOS, Android and web. */
export function confirmAction({ confirmLabel = 'Delete', message, title }: ConfirmOptions) {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }

  return new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { onPress: () => resolve(false), style: 'cancel', text: 'Cancel' },
        { onPress: () => resolve(true), style: 'destructive', text: confirmLabel },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
