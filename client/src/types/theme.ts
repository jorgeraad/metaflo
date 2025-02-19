export type ThemeVariant = 'primary' | 'secondary' | 'ghost';
export type ThemeSize = 'small' | 'medium' | 'large';
export type ComponentVariant = 'default' | 'feature' | 'workflow';

export interface ThemeColors {
    primary: string;
    secondary: string;
    surface: string;
    surfaceDark: string;
    text: string;
    textSecondary: string;
    border: string;
    error: string;
    success: string;
    warning: string;
}

export type SpacingUnit = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type SpacingScale = Record<SpacingUnit, string>;

export interface Theme {
    colors: ThemeColors;
    spacing: SpacingScale;
    borderRadius: SpacingScale;
    transitions: {
        default: string;
        fast: string;
        slow: string;
    };
}