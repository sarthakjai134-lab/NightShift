import {
    parseColor,
    getLuminance,
    getContrastRatio
} from "./analyzer/colorAnalyzer";

import {
    classifyElement,
    getElementSelector
} from "./analyzer/elementClassifier";

import {
    calculateCompatibilityScore
} from "./analyzer/compatibility";
import {
    detectCompatibilityIssue
} from "./analyzer/compatibility";



export function analyzeWebsite(root = document.body) {
    const elements = root === document.body
        ? root.querySelectorAll("*")
        : [root, ...root.querySelectorAll("*")];

    const priorityElements = root === document.body
        ? [...root.querySelectorAll("[id^='nightshift-']")]
        : [];

    const scanElements = root === document.body
        ? [...new Set([...priorityElements, ...elements])]
        : elements;

    const issues = [];

    let scannedElements = 0;

    for (const element of scanElements) {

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

        const type = classifyElement(element);

        const issue = detectCompatibilityIssue(
            type,
            luminance,
            contrast
        );

        

        if (issue) {
            issues.push({
                tag: element.tagName.toLowerCase(),
                type,
                severity: issue.severity,
                reason: issue.reason,
                id: element.id || null,
                selector: getElementSelector(element),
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
        analysisScope: root === document.body ? "full" : "incremental",
        scannedElements,
        detectedIssues: issues.length,
        critical,
        warnings,
        compatibilityScore: compatibility.score,
        compatibilityStatus: compatibility.status,
        elements: issues.slice(0, 30)
    };
}

