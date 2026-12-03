import { Image, Text, View } from 'react-native';
import { Icon } from './Icon';
const palettes = [
    { background: '#DCEBE0', foreground: '#35664F' },
    { background: '#E3E5F4', foreground: '#596595' },
    { background: '#F0E6D7', foreground: '#80602C' },
    { background: '#DCE9F1', foreground: '#476C88' },
    { background: '#F1E0E5', foreground: '#8B5167' },
];
export function Avatar({
    name,
    size = 48,
    group = false,
    uri,
}: {
    name: string;
    size?: number;
    group?: boolean;
    uri?: string | null;
}) {
    const hash = Array.from(name).reduce(
        (sum, letter) => sum + letter.charCodeAt(0),
        0,
    );
    const palette = palettes[hash % palettes.length];
    const initials =
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((word) => word[0])
            .join('')
            .toUpperCase() || '?';
    return (
        <View
            style={{
                width: size,
                height: size,
                borderRadius: size * 0.35,
                backgroundColor: palette.background,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
            }}
        >
            {uri ? (
                <Image source={{ uri }} style={{ width: size, height: size }} />
            ) : group ? (
                <Icon
                    name="group"
                    size={size * 0.5}
                    color={palette.foreground}
                />
            ) : (
                <Text
                    style={{
                        fontSize: size * 0.33,
                        fontWeight: '700',
                        letterSpacing: -0.5,
                        color: palette.foreground,
                    }}
                >
                    {initials}
                </Text>
            )}
        </View>
    );
}
