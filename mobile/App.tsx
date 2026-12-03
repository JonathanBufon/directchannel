// mobile/App.tsx
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
    NavigationContainer,
    createNavigationContainerRef,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onSessionExpired } from './src/services/api';
import { RootStackParamList } from './src/types/navigation';
import { RootNavigator } from './src/navigation/RootNavigator';
import { DialogProvider } from './src/components/organisms/DialogProvider';

const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
    useEffect(
        () =>
            onSessionExpired(() => {
                if (navigationRef.isReady())
                    navigationRef.reset({
                        index: 0,
                        routes: [{ name: 'Login' }],
                    });
            }),
        [],
    );

    return (
        <SafeAreaProvider>
            <DialogProvider>
                <NavigationContainer ref={navigationRef}>
                    <StatusBar style="dark" />
                    <RootNavigator />
                </NavigationContainer>
            </DialogProvider>
        </SafeAreaProvider>
    );
}
