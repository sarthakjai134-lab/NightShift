export function calculateCompatibilityScore(
    scannedElements,
    critical,
    warnings
) {
    const penalty = (critical * 12) + (warnings * 3);

    const scale = Math.max(1, scannedElements / 1000);

    const score = Math.max(
        0,
        Math.min(100, 100 - penalty / scale)
    );

    let status;

    if (score >= 90) {
        status = "Excellent";
    } else if (score >= 75) {
        status = "Good";
    } else if (score >= 50) {
        status = "Moderate";
    } else {
        status = "Poor";
    }

    return {
        score: Number(score.toFixed(1)),
        status
    };
}
export function detectCompatibilityIssue(type, luminance, contrast) {

    if (type === "media" || luminance <= 0.65) {
        return null;
    }

    if (contrast < 4.5) {
        return {
            severity: "critical",
            reason: "Poor text contrast"
        };
    }

    let reason = "Bright background detected";

    if (type === "form-input") {
        reason = "Bright form element detected";
    } else if (type === "button" || type === "button-link") {
        reason = "Bright interactive element detected";
    } else if (type === "navigation") {
        reason = "Bright navigation element detected";
    } else if (type === "container") {
        reason = "Bright container detected";
    }

    return {
        severity: "warning",
        reason
    };
}