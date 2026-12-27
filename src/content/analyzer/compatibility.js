// Calculate website compatibility score
export function calculateCompatibilityScore(
    scannedElements,
    critical,
    warnings
) {

    // Ensure valid numeric inputs
    scannedElements = Math.max(
        0,
        Number.isFinite(Number(scannedElements))
            ? Number(scannedElements)
            : 0
    );

    critical = Math.max(
        0,
        Number.isFinite(Number(critical))
            ? Number(critical)
            : 0
    );

    warnings = Math.max(
        0,
        Number.isFinite(Number(warnings))
            ? Number(warnings)
            : 0
    );


    // Calculate issue penalty
    const penalty = (critical * 12) + (warnings * 3);

    const scale = Math.max(
        1,
        scannedElements / 1000
    );


    // Calculate score between 0 and 100
    const score = Math.max(
        0,
        Math.min(
            100,
            100 - penalty / scale
        )
    );


    // Determine compatibility status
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


// Detect website compatibility issues
export function detectCompatibilityIssue(
    type,
    luminance,
    contrast
) {

    if (
        !Number.isFinite(luminance) ||
        !Number.isFinite(contrast)
    ) {
        return null;
    }


    // Media elements are excluded
    // Dark backgrounds are not considered problematic
    if (
        type === "media" ||
        luminance <= 0.65
    ) {
        return null;
    }


    // Critical issue: insufficient text contrast
    if (contrast < 4.5) {

        return {
            severity: "critical",
            reason: "Poor text contrast"
        };

    }


    // Warning: bright background
    let reason = "Bright background detected";

    if (type === "form-input") {

        reason = "Bright form element detected";

    } else if (
        type === "button" ||
        type === "button-link"
    ) {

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