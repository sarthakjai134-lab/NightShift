function parseColor(color) {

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


function getLuminance(color) {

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


function getContrastRatio(color1, color2) {

    const l1 = getLuminance(color1);
    const l2 = getLuminance(color2);

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);

}


function classifyElement(element) {

    const tag = element.tagName.toLowerCase();

    const role = element.getAttribute("role");

    const className =
        typeof element.className === "string"
            ? element.className.toLowerCase()
            : "";

    // Media elements
    if (
        ["img", "video", "canvas", "picture", "svg"].includes(tag)
    ) {
        return "media";
    }

    // Form elements
    if (
        ["input", "textarea", "select"].includes(tag)
    ) {
        return "form-input";
    }

    // Interactive elements
    if (
        tag === "button" ||
        role === "button" ||
        element.hasAttribute("onclick")
    ) {
        return "button";
    }

    // Links behaving like buttons
    if (
        tag === "a" &&
        (
            role === "button" ||
            className.includes("button") ||
            className.includes("btn")
        )
    ) {
        return "button-link";
    }

    // Navigation
    if (
        tag === "nav" ||
        role === "navigation"
    ) {
        return "navigation";
    }

    // Links
    if (tag === "a") {
        return "link";
    }

    // Editable elements
    if (element.isContentEditable) {
        return "editable";
    }

    // Containers
    if (
        ["div", "section", "article", "main", "aside"].includes(tag)
    ) {
        return "container";
    }

    return "other";

}

function calculateCompatibilityScore(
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


export function analyzeWebsite(root = document.body) {
    const elements = root === document.body
        ? root.querySelectorAll("*")
        : [root, ...root.querySelectorAll("*")];

    const issues = [];

    let scannedElements = 0;

    for (const element of elements) {

        if (scannedElements >= 2500) break;

        const style = getComputedStyle(element);

        const rect = element.getBoundingClientRect();

        if (
            rect.width < 40 ||
            rect.height < 25 ||
            style.display === "none" ||
            style.visibility === "hidden" ||
            Number(style.opacity) === 0
        ) {
            continue;
        }

        scannedElements++;

        const background = parseColor(style.backgroundColor);
        const textColor = parseColor(style.color);

        if (!background || !textColor) continue;

        if (background.a < 0.1) continue;

        const luminance = getLuminance(background);

        const contrast = getContrastRatio(background, textColor);

        if (luminance > 0.65) {

            const type = classifyElement(element);

            // Ignore media elements
            if (type === "media") continue;

            let severity = "warning";

            let reason = "Bright background detected";

            if (contrast < 4.5) {

                severity = "critical";

                reason = "Poor text contrast";

            } else if (type === "form-input") {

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

            issues.push({

                tag: element.tagName.toLowerCase(),

                type,

                severity,
                reason,
                id: element.id || null,
                className:
                    typeof element.className === "string"
                        ? element.className.slice(0, 150)
                        : null,
                background: style.backgroundColor,
                textColor: style.color,
                luminance: Number(luminance.toFixed(3)),
                contrastRatio: Number(contrast.toFixed(2)),
                width: Math.round(rect.width),
                height: Math.round(rect.height)
            });
        }
    }

    const critical = issues.filter(
        element => element.severity === "critical"
    ).length;

    const warnings = issues.filter(
        element => element.severity === "warning"
    ).length;

    const compatibility = calculateCompatibilityScore(
        scannedElements,
        critical,
        warnings
    );

    return {
        url: location.href,
        scannedElements,
        detectedIssues: issues.length,
        critical,
        warnings,
        compatibilityScore: compatibility.score,
        compatibilityStatus: compatibility.status,
        elements: issues.slice(0, 30)

    };

}

export function observeWebsiteChanges(callback) {
    let timeout = null;

    const observer = new MutationObserver((mutations) => {
        const addedElements = [];

        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {

                if (node.nodeType !== Node.ELEMENT_NODE) {
                    continue;
                }

                addedElements.push(node);
            }
        }

        if (addedElements.length === 0) {
            return;
        }

        clearTimeout(timeout);

        timeout = setTimeout(() => {

            // Remove nested elements if their parent is also added
            const filteredElements = addedElements.filter((element) => {
                return !addedElements.some((otherElement) => {
                    return otherElement !== element &&
                        otherElement.contains(element);
                });
            });

            let totalScanned = 0;
            let totalIssues = 0;
            let totalCritical = 0;
            let totalWarnings = 0;
            const allIssues = [];

            for (const element of filteredElements) {

                const report = analyzeWebsite(element);

                totalScanned += report.scannedElements;
                totalIssues += report.detectedIssues;
                totalCritical += report.critical;
                totalWarnings += report.warnings;

                allIssues.push(...report.elements);
            }

            console.log("NightShift: Incremental Analysis Complete");

            callback({
                url: location.href,
                analysisScope: "new-elements",
                scannedElements: totalScanned,
                detectedIssues: totalIssues,
                critical: totalCritical,
                warnings: totalWarnings,
                elements: allIssues.slice(0, 30)
            });

        }, 500);
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    return observer;
}