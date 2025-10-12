
import React, { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { Slot } from 'expo-router';
import { Provider as PaperProvider } from 'react-native-paper';
import { paperTheme } from '../theme/paperTheme';

function Root() {
  const { user } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    const inAuthGroup = segments[0] === '(auth)';

    if (user && inAuthGroup) {
      router.replace('/(main)');
    } else if (!user) {
      router.replace('/(auth)/login');
    }
  }, [user]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <PaperProvider theme={paperTheme}>
        <Root />
      </PaperProvider>
    </AuthProvider>
  );
}