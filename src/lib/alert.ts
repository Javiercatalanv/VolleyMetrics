// Phones use React Native's own alert; `alert.web.ts` stands in on the Mac and the web,
// where React Native's `Alert.alert` does nothing.
export { Alert } from 'react-native';
