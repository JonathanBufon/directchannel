import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import QRCode from 'react-native-qrcode-svg';
import {
    RootNavigationProp,
    VerifyContactRouteProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Label } from '../../components/atoms/Label';
import { Button } from '../../components/atoms/Button';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import {
    currentUserId,
    getIdentity,
    initializeIdentity,
    trustedKey,
} from '../../services/crypto';
import { errorMessage } from '../../services/http';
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
        <ScreenTemplate title={`Verificar ${params.name}`}>
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data && (
                <>
                    <View style={{ alignItems: 'center', marginVertical: 24 }}>
                        <QRCode
                            value={`directchannel:v2:${remote.data.code}`}
                            size={180}
                        />
                    </View>
                    <Label>
                        {remote.data.code.match(/.{1,4}/g)?.join(' ')}
                    </Label>
                    <Label variant="caption">
                        Abra a verificação desta conversa nos dois aparelhos e
                        compare o código completo por um canal confiável.
                        Confirme apenas se os códigos forem iguais.
                    </Label>
                    <ErrorMessage message={error} />
                    <Button
                        title="Comparei os códigos: são iguais"
                        isLoading={busy}
                        onPress={confirm}
                    />
                </>
            )}
        </ScreenTemplate>
    );
};
