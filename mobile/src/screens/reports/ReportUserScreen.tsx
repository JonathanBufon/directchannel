import { useDialog } from '../../components/organisms/DialogProvider';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
// mobile/src/screens/reports/ReportUserScreen.tsx
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import {
    ReportUserRouteProp,
    RootNavigationProp,
} from '../../types/navigation';

// Motivos canônicos conforme wireframes T10 e A04
const REASONS = [
    'Assédio ou contato indesejado',
    'Spam ou mensagens repetitivas',
    'Golpe, fraude ou conduta suspeita',
];

export const ReportUserScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const route = useRoute<ReportUserRouteProp>();
    const { userId, username } = route.params;

    const [selectedReason, setSelectedReason] = useState(REASONS[0]);
    const [description, setDescription] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmitReport = async () => {
        if (!selectedReason.trim()) {
            dialog.alert(
                'Motivo Obrigatório',
                'Selecione ou informe o motivo da denúncia.',
            );
            return;
        }

        setIsLoading(true);
        try {
            await api.report(Number(userId), selectedReason, description);

            // Substitui a rota atual pela tela de confirmação T23
            navigation.replace('ReportSent', {
                userId,
                contactName: username,
            });
        } catch (error) {
            dialog.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <ScreenHeader
                title="Denunciar usuário"
                onBack={() => navigation.goBack()}
            />

            {/* Identificação do Usuário Denunciado */}
            <View style={styles.userBadge}>
                <Label variant="body" style={styles.userLabel}>
                    Usuário:{' '}
                    <Label variant="body" style={styles.userHighlight}>
                        {username}
                    </Label>
                </Label>
            </View>

            {/* Seleção do Motivo Obrigatório (RF20) */}
            <View style={styles.fieldBox}>
                <Label variant="body" style={styles.fieldLabel}>
                    Motivo (obrigatório)
                </Label>

                {REASONS.map((reason) => {
                    const isSelected = selectedReason === reason;
                    return (
                        <Pressable
                            key={reason}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: isSelected }}
                            onPress={() => setSelectedReason(reason)}
                            style={[
                                styles.reasonCard,
                                isSelected
                                    ? styles.reasonCardSelected
                                    : undefined,
                            ]}
                        >
                            <View
                                style={[
                                    styles.radio,
                                    isSelected
                                        ? styles.radioSelected
                                        : undefined,
                                ]}
                            >
                                {isSelected ? (
                                    <View style={styles.radioInner} />
                                ) : null}
                            </View>
                            <Label variant="body" style={styles.reasonText}>
                                {reason}
                            </Label>
                        </Pressable>
                    );
                })}
            </View>

            {/* Descrição dos Fatos (Multilinha) */}
            <View style={styles.fieldBox}>
                <Label variant="body" style={styles.fieldLabel}>
                    Descrição do comportamento
                </Label>
                <TextInput
                    accessibilityLabel="Descrição do comportamento"
                    placeholder="Descreva o que aconteceu de forma objetiva..."
                    placeholderTextColor={colors.textSecondary}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    maxLength={2000}
                    numberOfLines={4}
                    style={styles.textArea}
                />
            </View>

            {/* Aviso de Privacidade Estrito do DirectChannel */}
            <SecurityNotice
                title="Seu histórico continua privado"
                description="Não inclua mensagens ou arquivos na descrição. A denúncia não libera as chaves de leitura do histórico."
            />

            {/* Botão de Envio */}
            <Button
                title="Enviar denúncia"
                variant="primary"
                isLoading={isLoading}
                onPress={handleSubmitReport}
                style={styles.submitButton}
            />

            {/* Cancelar */}
            <Pressable
                onPress={() => navigation.goBack()}
                style={styles.cancelLink}
            >
                <Label variant="body" style={styles.cancelText}>
                    Cancelar
                </Label>
            </Pressable>
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    userBadge: {
        backgroundColor: colors.surface,
        padding: spacing.md,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.lg,
    },
    userLabel: {
        color: colors.textSecondary,
    },
    userHighlight: {
        fontWeight: '700',
        color: colors.text,
    },
    fieldBox: {
        marginBottom: spacing.lg,
    },
    fieldLabel: {
        fontWeight: '600',
        marginBottom: spacing.xs,
        color: colors.text,
    },
    reasonCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        padding: spacing.md,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.xs,
    },
    reasonCardSelected: {
        borderColor: colors.primary,
        backgroundColor: colors.protection,
    },
    radio: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    radioSelected: {
        borderColor: colors.primary,
    },
    radioInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: colors.primary,
    },
    reasonText: {
        flex: 1,
        fontWeight: '500',
        color: colors.text,
    },
    textArea: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.md,
        padding: spacing.md,
        minHeight: 100,
        textAlignVertical: 'top',
        fontSize: 15,
        color: colors.text,
    },
    submitButton: {
        width: '100%',
        marginBottom: spacing.md,
    },
    cancelLink: {
        alignItems: 'center',
        paddingVertical: spacing.sm,
        marginBottom: spacing.xl,
    },
    cancelText: {
        color: colors.text,
        fontWeight: '500',
    },
});
