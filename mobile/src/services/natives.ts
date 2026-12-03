// mobile/src/services/natives.ts
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';

// Interface para retorno padronizado de coordenadas
export interface GeoCoordinates {
    latitude: number;
    longitude: number;
}

// Configura o comportamento das notificações quando o app está aberto em primeiro plano.
let notifications: Promise<typeof import('expo-notifications')> | undefined;
function loadNotifications() {
    return (notifications ??= import('expo-notifications').then((module) => {
        setupNotificationHandler(module);
        return module;
    }));
}
function setupNotificationHandler(
    Notifications: typeof import('expo-notifications'),
): void {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
}

// Solicita permissão para emissão de notificações
export async function requestNotificationPermission(): Promise<boolean> {
    const Notifications = await loadNotifications();
    const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    return finalStatus === 'granted';
}

// Dispara uma notificação local agendada.
export async function sendLocalNotification(
    title: string,
    body: string,
    delayInSeconds: number = 2,
): Promise<void> {
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
        throw new Error(
            'Permissão de notificações não concedida pelo usuário.',
        );
    }

    const Notifications = await loadNotifications();
    await Notifications.scheduleNotificationAsync({
        content: {
            title,
            body,
            sound: true,
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: delayInSeconds,
        },
    });
}

/**
 * Solicita permissão e abre a câmera para captura de foto.
 * Retorna o URI local da imagem capturada ou null se o usuário cancelar.
 */
export async function capturePhoto(): Promise<string | null> {
    // Solicita permissão em tempo de execução
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
        throw new Error('Permissão de acesso à câmera negada.');
    }

    const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1], // Quadrado para avatar/perfil
        quality: 0.8,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
        return null;
    }

    return result.assets[0].uri;
}

/**
 * Solicita permissão e abre a galeria do aparelho.
 * Retorna o URI da imagem selecionada ou null se cancelar.
 */
export async function pickImageFromGallery(): Promise<string | null> {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
        throw new Error('Permissão de acesso à galeria negada.');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
        return null;
    }

    return result.assets[0].uri;
}

// Solicita permissão e obtém as coordenadas geográficas atuais do aparelho.
export async function getCurrentCoordinates(): Promise<GeoCoordinates> {
    // Solicita permissão apenas enquanto o app estiver em uso (regra da seção 8 do material)
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
        throw new Error('Permissão de localização negada.');
    }

    const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
    });

    return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
    };
}

// Seletor de documentos
export interface SelectedDocument {
    name: string;
    size?: number; // Tamanho em bytes
    uri: string;
    mimeType?: string;
}

/** Selects a chat photo without the profile avatar's square crop or recompression. */
export async function pickChatPhoto(): Promise<SelectedDocument | null> {
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        preferredAssetRepresentationMode:
            ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    if (result.canceled || !result.assets?.length) return null;
    return chatPhotoDocument(result.assets[0]);
}

export async function captureChatPhoto(): Promise<SelectedDocument | null> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted)
        throw new Error('Permissão de acesso à câmera negada.');
    const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
    });
    if (result.canceled || !result.assets?.length) return null;
    return chatPhotoDocument(result.assets[0]);
}

function chatPhotoDocument(asset: ImagePicker.ImagePickerAsset): SelectedDocument {
    const name =
        asset.fileName ||
        decodeURIComponent(asset.uri.split('/').pop()?.split('?')[0] || 'foto');
    const extension = name.split('.').pop()?.toLowerCase();
    const types: Record<string, string> = {
        heic: 'image/heic',
        heif: 'image/heif',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
    };
    return {
        uri: asset.uri,
        name,
        size: asset.fileSize,
        mimeType:
            asset.mimeType ||
            types[extension ?? ''] ||
            'application/octet-stream',
    };
}

/**
 * Abre o gerenciador de arquivos nativo do aparelho para seleção de documentos.
 * Retorna os metadados do arquivo ou null caso o usuário cancele.
 */
export async function pickDocument(): Promise<SelectedDocument | null> {
    const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'text/*'],
        copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
        return null;
    }

    const asset = result.assets[0];

    return {
        name: asset.name,
        size: asset.size,
        uri: asset.uri,
        mimeType: asset.mimeType,
    };
}
