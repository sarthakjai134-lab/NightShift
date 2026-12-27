// Parse CSS RGB and RGBA colors
export function parseColor(color) {

    if (typeof color !== "string") {
        return null;
    }

    const match = color.match(
        /^rgba?\(\s*(.+?)\s*\)$/i
    );

    if (!match) {
        return null;
    }

    const values = match[1]
        .replace(/\s*\/\s*/, " ")
        .replace(/,/g, " ")
        .trim()
        .split(/\s+/);

    if (values.length < 3 || values.length > 4) {
        return null;
    }

    const channels = values.slice(0, 3).map(Number);

    if (
        channels.some(
            value => !Number.isFinite(value) ||
                value < 0 ||
                value > 255
        )
    ) {
        return null;
    }

    let alpha = 1;

    if (values.length === 4) {

        alpha = Number(
            values[3].replace("%", "")
        );

        if (!Number.isFinite(alpha)) {
            return null;
        }

        if (values[3].endsWith("%")) {
            alpha /= 100;
        }

        if (alpha < 0 || alpha > 1) {
            return null;
        }

    }

    return {
        r: channels[0],
        g: channels[1],
        b: channels[2],
        a: alpha
    };

}


// Calculate WCAG relative luminance
export function getLuminance(color) {

    if (
        !color ||
        ![color.r, color.g, color.b].every(
            value => Number.isFinite(value) &&
                value >= 0 &&
                value <= 255
        )
    ) {
        return null;
    }

    const channels = [
        color.r,
        color.g,
        color.b
    ].map(value => {

        value /= 255;

        return value <= 0.04045
            ? value / 12.92
            : Math.pow(
                (value + 0.055) / 1.055,
                2.4
            );

    });

    return (
        0.2126 * channels[0] +
        0.7152 * channels[1] +
        0.0722 * channels[2]
    );

}


// Calculate WCAG contrast ratio
export function getContrastRatio(color1, color2) {

    const l1 = getLuminance(color1);
    const l2 = getLuminance(color2);

    if (l1 === null || l2 === null) {
        return null;
    }

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (
        (lighter + 0.05) /
        (darker + 0.05)
    );

}