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


export function getThemeOptions(settings) {

    const selectedTheme = THEMES[settings.preset] || THEMES.midnight;

    return {
        mode: 1,

        brightness: settings.brightness,
        contrast: settings.contrast,

        sepia: selectedTheme.sepia,

        darkSchemeBackgroundColor: selectedTheme.background,
        darkSchemeTextColor: selectedTheme.text
    };

}