export const DEFAULT_SETTINGS = {
    enabled: false,
    preset: "midnight",
    brightness: 100,
    contrast: 90
};

export const THEMES = {
    midnight: {
        name: "Midnight",
        background: "#181a1b",
        text: "#e8e6e3",
        sepia: 0
    },

    oled: {
        name: "OLED",
        background: "#000000",
        text: "#ffffff",
        sepia: 0
    },

    warm: {
        name: "Warm",
        background: "#241f1a",
        text: "#e8dccb",
        sepia: 20
    },

    soft: {
        name: "Soft Dark",
        background: "#20242b",
        text: "#dce3ec",
        sepia: 0
    }
};

function normalizeValue(value, fallback) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return fallback;
    }

    return Math.max(0, Math.min(200, number));
}

export function getThemeOptions(settings = {}) {
    const preset = THEMES[settings.preset]
        ? settings.preset
        : DEFAULT_SETTINGS.preset;

    const selectedTheme = THEMES[preset];

    return {
        mode: 1,

        brightness: normalizeValue(
            settings.brightness,
            DEFAULT_SETTINGS.brightness
        ),

        contrast: normalizeValue(
            settings.contrast,
            DEFAULT_SETTINGS.contrast
        ),

        sepia: selectedTheme.sepia,

        darkSchemeBackgroundColor: selectedTheme.background,
        darkSchemeTextColor: selectedTheme.text
    };
}