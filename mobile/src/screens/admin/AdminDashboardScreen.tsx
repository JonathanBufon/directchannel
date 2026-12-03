import { useDialog } from '../../components/organisms/DialogProvider';
import { Icon } from '../../components/atoms/Icon';
// mobile/src/screens/admin/AdminDashboardScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { logout } from '../../services/auth';
import { errorMessage } from '../../services/http';
import { colors, dimensions, radii, spacing } from '../../theme';
import { RootNavigationProp } from '../../types/navigation';

export const AdminDashboardScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();

    const remote = useRemote(useCallback(() => api.dashboard(), []));
    const [busy, setBusy] = useState(false);

    const handleAdminLogout = () => {
        dialog.alert(
            'Encerrar Sessão',
            'Deseja sair do painel administrativo?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Sair',
                    style: 'destructive',
                    onPress: async () => {
                        setBusy(true);
                        try {
                            await logout();
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'Login' }],
                            });
                        } catch (error) {
                            dialog.alert('Erro', errorMessage(error));
                        } finally {
                            setBusy(false);
                        }
                    },
                },
            ],
        );
    };

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <View style={styles.header}>
                <Label variant="title" style={styles.headerTitle}>
                    Administração
                </Label>
                <Label variant="caption" style={styles.headerSubtitle}>
                    Painel de controle e governança da plataforma
                </Label>
            </View>

            <RemoteState {...remote} retry={remote.refresh} />
            {/* Cartões de Indicadores Operacionais (RF21) */}
            <View style={styles.metricsContainer}>
                {/* KPI 1: Usuários Ativos */}
                <View style={styles.metricCard}>
                    <Label variant="caption" style={styles.metricLabel}>
                        Usuários ativos
                    </Label>
                    <Label variant="title" style={styles.metricNumber}>
                        {remote.data?.active_users ?? '—'}
                    </Label>
                </View>

                {/* KPI 2: Denúncias Pendentes */}
                <View style={styles.metricCard}>
                    <Label variant="caption" style={styles.metricLabel}>
                        Denúncias pendentes
                    </Label>
                    <Label variant="title" style={styles.metricPendingNumber}>
                        {remote.data?.received_reports ?? '—'}
                    </Label>
                </View>
            </View>

            <Button
                title="Abrir aplicativo"
                variant="secondary"
                onPress={() => navigation.navigate('Main')}
            />
            {/* Menu de Ações Administrativas */}
            <View style={styles.menuCard}>
                {/* 1. Gerenciar Usuários (A02) */}
                <Pressable
                    style={styles.menuRow}
                    onPress={() => navigation.navigate('AdminUsers')}
                >
                    <Label variant="body" style={styles.menuText}>
                        Gerenciar usuários
                    </Label>
                    <Icon name="right" size={18} color={colors.textSecondary} />
                </Pressable>

                {/* 2. Analisar Denúncias (A04) */}
                <Pressable
                    style={styles.menuRow}
                    onPress={() => navigation.navigate('AdminReports')}
                >
                    <Label variant="body" style={styles.menuText}>
                        Analisar denúncias
                    </Label>
                    <Icon name="right" size={18} color={colors.textSecondary} />
                </Pressable>

                {/* 3. Configurações (A06) */}
                <Pressable
                    style={styles.menuRow}
                    onPress={() => navigation.navigate('AdminSettings')}
                >
                    <Label variant="body" style={styles.menuText}>
                        Configurações
                    </Label>
                    <Icon name="right" size={18} color={colors.textSecondary} />
                </Pressable>

                {/* 4. Sair */}
                <Pressable
                    style={[styles.menuRow, styles.lastRow]}
                    disabled={busy}
                    onPress={handleAdminLogout}
                >
                    <Label variant="body" style={styles.logoutText}>
                        Sair
                    </Label>
                    <Icon name="right" size={18} color={colors.textSecondary} />
                </Pressable>
            </View>
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    header: {
        marginBottom: spacing.lg,
    },
    headerTitle: {
        fontWeight: '700',
        color: colors.text,
    },
    headerSubtitle: {
        color: colors.textSecondary,
        marginTop: spacing.xs,
    },
    metricsContainer: {
        marginBottom: spacing.xl,
        gap: spacing.md,
    },
    metricCard: {
        backgroundColor: colors.surface,
        padding: spacing.lg,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
    },
    metricLabel: {
        color: colors.textSecondary,
        fontWeight: '500',
        marginBottom: spacing.xs,
    },
    metricNumber: {
        fontSize: 32,
        fontWeight: '700',
        color: colors.primary,
    },
    metricPendingNumber: {
        fontSize: 32,
        fontWeight: '700',
        color: colors.error,
    },
    menuCard: {
        backgroundColor: colors.surface,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
    },
    menuRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        minHeight: dimensions.minTouchArea,
    },
    lastRow: {
        borderBottomWidth: 0,
    },
    menuText: {
        fontWeight: '600',
        color: colors.text,
    },
    logoutText: {
        fontWeight: '600',
        color: colors.error,
    },
});
