import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Avatar } from '../../components/atoms/Avatar';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import {
    currentUserId,
    getIdentity,
    initializeIdentity,
    trustedKey,
} from '../../services/crypto';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import {
    RootNavigationProp,
    VerifyContactRouteProp,
} from '../../types/navigation';
export const VerifyContactScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<VerifyContactRouteProp>();
    const [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const remote = useRemote(
        useCallback(async () => {
            await initializeIdentity();
            const identity = await getIdentity(await currentUserId()),
                peer = await api.publicKey(params.userId);
            const code = await Crypto.digestStringAsync(
                Crypto.CryptoDigestAlgorithm.SHA256,
                [identity.publicKey, peer.public_payload].sort().join(':'),
            );
            return { code, key: peer.public_payload };
        }, [params.userId]),
    );
    const confirm = async () => {
        if (!remote.data) return;
        setBusy(true);
        setError(null);
        try {
            await trustedKey(Number(params.userId), true, remote.data.key);
            navigation.goBack();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    return (
        <ScreenTemplate>
            <ScreenHeader
                title="Verificar contato"
                onBack={() => navigation.goBack()}
            />
            <View style={styles.hero}>
                <Avatar name={params.name} size={72} />
                <Label variant="subtitle" style={styles.name}>
                    {params.name}
                </Label>
                <Label variant="caption">
                    Confirme a identidade do contato
                </Label>
            </View>
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data && (
                <>
                    <View style={{ alignItems: 'center', marginVertical: 24 }}>
                        <QRCode
                            value={`directchannel:v2:${remote.data.code}`}
                            size={180}
                        />
                    </View>
                    <Label selectable style={styles.fingerprint}>
                        {remote.data.code.match(/.{1,4}/g)?.join(' ')}
                    </Label>
                    <Label variant="caption" style={styles.instructions}>
                        Abra a verificação desta conversa nos dois aparelhos e
                        compare o código completo por um canal confiável.
                        Confirme apenas se os códigos forem iguais.
                    </Label>
                    <ErrorMessage message={error} />
                    <Button
                        title="Comparei os códigos: são iguais"
                        icon="shield"
                        isLoading={busy}
                        onPress={confirm}
                    />
                </>
            )}
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    hero: { alignItems: 'center', gap: 6, paddingTop: spacing.md },
    name: { marginTop: spacing.sm },
    fingerprint: {
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
        fontSize: 17,
        lineHeight: 30,
        letterSpacing: 1,
        color: colors.primary,
        textAlign: 'center',
        padding: 18,
        backgroundColor: colors.surface,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        textTransform: 'uppercase',
    },
    instructions: { marginVertical: spacing.md, lineHeight: 20 },
});
