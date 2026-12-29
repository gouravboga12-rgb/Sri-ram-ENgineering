import { Alert } from 'react-native';

/**
 * Displays a native confirmation dialog before saving payments, bills, or ledger records.
 * Resolves to true if the user confirms, or false if cancelled.
 */
export function confirmAction(title, message, confirmLabel = 'Confirm & Save') {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
