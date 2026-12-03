// Tokens da referência directchannel-mockup. Use estes valores nos componentes.
export const colors = {
    primary: '#0C665D',
    primaryPressed: '#07554E',
    background: '#F8FAF9',
    surface: '#FFFFFF',
    protection: '#E2F3ED',
    outgoing: '#DCEFE7',
    text: '#152925',
    textSecondary: '#61746D',
    border: '#E4EBE7',
    borderFocus: '#0C665D',
    error: '#B33D3D',
    errorSurface: '#FFF0EF',
    success: '#23744F',
    disabled: '#C5D3CD',
} as const;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radii = {
    xs: 4,
    sm: 10,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
} as const;
export const typography = {
    title: 28,
    subtitle: 18,
    body: 15,
    caption: 12,
} as const;
export const dimensions = {
    buttonHeight: 50,
    inputHeight: 50,
    minTouchArea: 44,
} as const;
