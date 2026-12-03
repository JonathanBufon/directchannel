import { useDialog } from '../../components/organisms/DialogProvider';
import { Icon } from '../../components/atoms/Icon';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/groups/CreateGroupScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Label } from '../../components/atoms/Label';
import { UserSearch } from '../../components/molecules/UserSearch';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import type { PublicUser } from '../../types/api';
import { RootNavigationProp } from '../../types/navigation';

export const CreateGroupScreen: React.FC = () => {
    const dialog = useDialog();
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
            dialog.alert(
                'Campo Obrigatório',
                'Informe um nome com pelo menos três caracteres.',
            );
            return;
        }
        if (selectedIds.length === 0) {
            dialog.alert(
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
            dialog.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    const filteredContacts = selected;

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <ScreenHeader
                title="Criar grupo"
                onBack={() => navigation.goBack()}
            />

            {/* Campo: Nome do Grupo */}
            <View style={styles.fieldBox}>
                <Label variant="body" style={styles.fieldLabel}>
                    Nome do grupo
                </Label>
                <Input
                    accessibilityLabel="Nome do grupo"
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
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isSelected }}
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
                                    <Icon
                                        name="check"
                                        color={colors.surface}
                                        size={16}
                                    />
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
                icon="group"
                variant="primary"
                isLoading={isLoading}
                onPress={handleCreateGroup}
                style={styles.submitButton}
            />
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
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
