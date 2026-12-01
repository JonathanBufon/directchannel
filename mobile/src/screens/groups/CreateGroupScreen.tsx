// mobile/src/screens/groups/CreateGroupScreen.tsx
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { UserSearch } from '../../components/molecules/UserSearch';
import type { PublicUser } from '../../types/api';
import React, { useState } from 'react';
import { View, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Label } from '../../components/atoms/Label';
import { Input } from '../../components/atoms/Input';
import { Button } from '../../components/atoms/Button';
import { colors, spacing, radii } from '../../theme';

export const CreateGroupScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [groupName, setGroupName] = useState('');
    const [selected, setSelected] = useState<PublicUser[]>([]);
    const selectedIds = selected.map((u) => String(u.id));
    const [isLoading, setIsLoading] = useState(false);

    const toggleContact = (id: string) =>
        setSelected((prev) => prev.filter((u) => String(u.id) !== id));
    const select = (user: PublicUser) =>
        setSelected((prev) =>
            prev.some((u) => u.id === user.id)
                ? prev.filter((u) => u.id !== user.id)
                : [...prev, user],
        );

    const handleCreateGroup = async () => {
        const trimmed = groupName.trim();
        if (trimmed.length < 3) {
            Alert.alert(
                'Campo Obrigatório',
                'Informe um nome com pelo menos três caracteres.',
            );
            return;
        }
        if (selectedIds.length === 0) {
            Alert.alert(
                'Participantes',
                'Selecione ao menos um participante para o grupo.',
            );
            return;
        }

        setIsLoading(true);
        try {
            const group = await api.createGroup(
                trimmed,
                selected.map((u) => u.id),
            );
            navigation.replace('GroupChat', {
                groupId: String(group.id),
                groupName: group.name,
                memberCount: group.member_count,
            });
        } catch (error) {
            Alert.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    const filteredContacts = selected;

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <View style={styles.header}>
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={styles.backButton}
                >
                    <Label variant="title" style={styles.backIcon}>
                        ‹
                    </Label>
                </Pressable>
                <Label variant="title" style={styles.headerTitle}>
                    Criar grupo
                </Label>
            </View>

            {/* Campo: Nome do Grupo */}
            <View style={styles.fieldBox}>
                <Label variant="body" style={styles.fieldLabel}>
                    Nome do grupo
                </Label>
                <Input
                    placeholder="Equipe do projeto"
                    value={groupName}
                    onChangeText={setGroupName}
                    style={styles.input}
                />
            </View>

            <View style={styles.fieldBox}>
                <UserSearch
                    onSelect={select}
                    selected={selected.map((u) => u.id)}
                />
            </View>

            {/* Lista de Seleção com Checkbox */}
            <View style={styles.contactsCard}>
                {filteredContacts.map((contact) => {
                    const isSelected = selectedIds.includes(String(contact.id));
                    return (
                        <Pressable
                            key={contact.id}
                            onPress={() => toggleContact(String(contact.id))}
                            style={styles.contactRow}
                        >
                            <View
                                style={[
                                    styles.checkbox,
                                    isSelected
                                        ? styles.checkboxSelected
                                        : styles.checkboxUnselected,
                                ]}
                            >
                                {isSelected ? (
                                    <Label
                                        variant="body"
                                        style={styles.checkmark}
                                    >
                                        ✓
                                    </Label>
                                ) : null}
                            </View>

                            <View style={styles.contactInfo}>
                                <Label
                                    variant="body"
                                    style={styles.contactName}
                                >
                                    {contact.name}
                                </Label>
                                <Label variant="caption">
                                    {contact.username}
                                </Label>
                            </View>
                        </Pressable>
                    );
                })}
            </View>

            {/* Botão de Criação */}
            <Button
                title="Criar grupo"
                variant="primary"
                isLoading={isLoading}
                onPress={handleCreateGroup}
                style={styles.submitButton}
            />
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    backButton: {
        paddingRight: spacing.md,
        paddingVertical: spacing.xs,
    },
    backIcon: {
        color: colors.text,
        fontSize: 28,
        lineHeight: 32,
    },
    headerTitle: {
        fontWeight: '700',
        color: colors.text,
    },
    fieldBox: {
        marginBottom: spacing.md,
    },
    fieldLabel: {
        fontWeight: '500',
        marginBottom: spacing.xs,
    },
    input: {
        backgroundColor: colors.surface,
    },
    contactsCard: {
        backgroundColor: colors.surface,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.xl,
        overflow: 'hidden',
    },
    contactRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    checkbox: {
        width: 24,
        height: 24,
        borderRadius: radii.sm,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    checkboxSelected: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    checkboxUnselected: {
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    checkmark: {
        color: '#FFFFFF',
        fontWeight: '700',
        fontSize: 14,
    },
    contactInfo: {
        flex: 1,
    },
    contactName: {
        fontWeight: '600',
        color: colors.text,
    },
    submitButton: {
        width: '100%',
        marginBottom: spacing.xl,
    },
});
