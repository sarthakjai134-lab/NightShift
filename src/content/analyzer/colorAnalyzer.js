export function parseColor(color) {
    const match = color.match(/rgba?\(([^)]+)\)/);

    if (!match) return null;

    const values = match[1].split(",").map(Number);

    return {
        r: values[0],
        g: values[1],
        b: values[2],
        a: values.length === 4 ? values[3] : 1
    };
}

export function getLuminance(color) {
    const channels = [color.r, color.g, color.b].map(value => {
        value /= 255;

        return value <= 0.04045
            ? value / 12.92
            : Math.pow((value + 0.055) / 1.055, 2.4);
    });

    return (
        0.2126 * channels[0] +
        0.7152 * channels[1] +
        0.0722 * channels[2]
    );
}

export function getContrastRatio(color1, color2) {
    const l1 = getLuminance(color1);
    const l2 = getLuminance(color2);

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);
}