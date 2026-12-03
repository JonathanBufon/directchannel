import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme';

// Ícones vetoriais da referência; sem fontes, downloads ou dependências novas.
const paths = {
    chat: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8Z',
    shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z m-3-10 2 2 4-4',
    lock: 'M7 10h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z M8 10V7a4 4 0 0 1 8 0v3 m-4 4v3',
    search: 'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z m-2 5 5 5',
    plus: 'M12 5v14M5 12h14',
    back: 'm15 18-6-6 6-6',
    right: 'm9 18 6-6-6-6',
    group: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 m20 0v-2a4 4 0 0 0-3-3.9 M16 3a4 4 0 0 1 0 8 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
    send: 'm22 2-7 20-4-9-9-4 20-7Z M22 2 11 13',
    check: 'm5 12 4 4L19 6',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 m-8 4h5',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
    flag: 'M4 22V3 m0 1c5-4 10 4 16 0v11c-6 4-11-4-16 0',
    ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M6 6l12 12',
    key: 'M13 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z m-1-4 9-9 m-5 5 3 3 m-6 0 3 3',
    edit: 'm14 5 5 5 M4 20l5-1L21 7l-5-5L4 14Z',
    logout: 'M10 3H4v18h6 m4-4 5-5-5-5 m5 5H9',
    download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
    archive: 'M3 3h18v5H3Z M5 8v13h14V8 m-9 4h4',
    more: 'M12 5h.01 M12 12h.01 M12 19h.01',
    close: 'm6 6 12 12 M18 6 6 18',
    refresh:
        'M20 7v5h-5 M4 17v-5h5 M6.1 6.1A8 8 0 0 1 19 8l1 4 M4 12l1 4a8 8 0 0 0 12.9 1.9',
    mail: 'M3 5h18v14H3Z m0 0 9 7 9-7',
    camera: 'M3 7h4l2-3h6l2 3h4v14H3Z M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    alert: 'm12 3 10 18H2Z M12 9v4 m0 4h.01',
} as const;
export type IconName = keyof typeof paths;
export function Icon({
    name,
    size = 22,
    color = colors.primary,
    strokeWidth = 1.7,
}: {
    name: IconName;
    size?: number;
    color?: string;
    strokeWidth?: number;
}) {
    return (
        <Svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            accessible={false}
        >
            <Path
                d={paths[name]}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </Svg>
    );
}
