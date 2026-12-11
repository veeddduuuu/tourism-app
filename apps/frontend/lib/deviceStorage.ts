import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export function readDevice(key: string) {
  return Platform.OS === 'web' ? Promise.resolve().then(() => window.localStorage.getItem(key)) : AsyncStorage.getItem(key);
}

export function writeDevice(key: string, value: string) {
  return Platform.OS === 'web' ? Promise.resolve().then(() => window.localStorage.setItem(key, value)) : AsyncStorage.setItem(key, value);
}
