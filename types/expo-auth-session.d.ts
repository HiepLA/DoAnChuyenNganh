import 'expo-auth-session/build/providers/Google';
import 'expo-auth-session/providers/google';

declare module 'expo-auth-session/build/providers/Google' {
  interface GoogleAuthRequestConfig {
    expoClientId?: string;
  }
}

declare module 'expo-auth-session/providers/google' {
  interface GoogleAuthRequestConfig {
    expoClientId?: string;
  }
}

export {};
