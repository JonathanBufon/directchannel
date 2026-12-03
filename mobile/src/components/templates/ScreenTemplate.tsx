// mobile/src/components/templates/ScreenTemplate.tsx
import React from 'react';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme';
import { ScreenHeader } from '../molecules/ScreenHeader';

export interface ScreenTemplateProps {
    title?: string;
    onBack?: () => void;
    subtitle?: string;
    children: React.ReactNode;
    contentContainerStyle?: ViewStyle;
    scrollable?: boolean;
}

export const ScreenTemplate: React.FC<ScreenTemplateProps> = ({
    title,
    onBack,
    subtitle,
    children,
    contentContainerStyle,
    scrollable = true,
}) => {
    const content = (
        <>
            {title ? (
                <ScreenHeader
                    title={title}
                    subtitle={subtitle}
                    onBack={onBack}
                />
            ) : null}
            {children}
        </>
    );

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            {scrollable ? (
                <ScrollView
                    automaticallyAdjustContentInsets={false}
                    contentInsetAdjustmentBehavior="never"
                    contentContainerStyle={[
                        styles.scrollContent,
                        contentContainerStyle,
                    ]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {content}
                </ScrollView>
            ) : (
                <View style={[styles.staticContent, contentContainerStyle]}>
                    {content}
                </View>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scrollContent: {
        paddingHorizontal: 18,
        paddingTop: spacing.md,
        paddingBottom: spacing.lg,
        flexGrow: 1,
    },
    staticContent: {
        flex: 1,
        paddingHorizontal: 18,
        paddingTop: spacing.md,
        paddingBottom: spacing.lg,
    },
});
