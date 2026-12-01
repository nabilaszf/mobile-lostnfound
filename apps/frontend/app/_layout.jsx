import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../services/authContext';
import { NetworkSyncProvider } from '../services/networkSyncContext';
import { ToastProvider } from '../services/toastContext';
import { NetworkStatusBanner } from '../components/NetworkStatusBanner';
import { MONO_COLORS } from '../constants/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    JetBrainsMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NetworkSyncProvider>
          <ToastProvider>
            <StatusBar style="light" />
            <NetworkStatusBanner />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: MONO_COLORS.outerFrame },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="item/[id]" />
              <Stack.Screen name="item/edit/[id]" />
              <Stack.Screen name="chat/[roomId]" />
            </Stack>
          </ToastProvider>
        </NetworkSyncProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
