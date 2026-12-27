const STYLE_ID = "nightshift-correction-styles";
const MARKER_ATTRIBUTE = "data-nightshift-correction-id";

const corrections = new Map();
const correctionStyles = new Map();

let nextCorrectionId = 1;
let correctionStylesSuspended = false;

const correctionStats = {
    darkReaderResolved: 0,
    nightShiftApplied: 0,
    remainingIssues: 0
};


// Check whether an element belongs to NightShift itself
function isNightShiftInternal(element) {

    let current = element;

    while (current) {

        if (
            current.nodeType === Node.ELEMENT_NODE &&
            current.hasAttribute("data-nightshift-internal")
        ) {
            return true;
        }

        const root = current.getRootNode();

        if (root instanceof ShadowRoot) {
            current = root.host;
        } else {
            break;
        }

    }

    return false;

}


// Check whether an element is eligible for correction
function isEligibleIssue(issue) {

    if (!issue || !issue.element) {
        return false;
    }

    const element = issue.element;

    if (
        element.nodeType !== Node.ELEMENT_NODE ||
        !element.isConnected ||
        isNightShiftInternal(element)
    ) {
        return false;
    }

    if (
        issue.type === "media" ||
        [
            "IMG",
            "VIDEO",
            "CANVAS",
            "SVG",
            "PICTURE"
        ].includes(element.tagName)
    ) {
        return false;
    }

    if (issue.type === "container") {
        return false;
    }

    if (issue.severity === "critical") {
        return true;
    }

    return [
        "button",
        "button-link",
        "form-input"
    ].includes(issue.type);

}


// Assign a unique marker to an element
function assignMarker(element) {

    const existing = corrections.get(element);

    if (existing) {
        return existing;
    }

    const token = String(nextCorrectionId++);

    const previousValue = element.getAttribute(
        MARKER_ATTRIBUTE
    );

    element.setAttribute(
        MARKER_ATTRIBUTE,
        token
    );

    return {
        token,
        previousValue
    };

}


// Generate targeted correction CSS
function generateCorrection(issue, token) {

    const selector =
        `[${MARKER_ATTRIBUTE}="${token}"]`;

    const styles = [
        "background-color: #20242c !important;",
        "color: #e8edf5 !important;",
        "border-color: #46505f !important;"
    ];

    if (
        issue.type === "button" ||
        issue.type === "button-link"
    ) {
        styles.push("box-shadow: none !important;");
    }

    return `${selector} { ${styles.join(" ")} }`;

}


// Get the stylesheet container for a DOM root
function getStyleContainer(root) {

    if (root?.nodeType === Node.DOCUMENT_NODE) {
        return root.head || root.documentElement;
    }

    if (root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
        return root;
    }

    return null;

}


// Create or retrieve a stylesheet for a DOM root
function getCorrectionStyle(root) {

    if (correctionStyles.has(root)) {
        return correctionStyles.get(root);
    }

    const container = getStyleContainer(root);

    if (!container) {
        return null;
    }

    const ownerDocument =
        root.nodeType === Node.DOCUMENT_NODE
            ? root
            : root.ownerDocument;

    if (!ownerDocument) {
        return null;
    }

    const style = ownerDocument.createElement("style");

    style.id = STYLE_ID;

    style.setAttribute(
        "data-nightshift-internal",
        "true"
    );

    correctionStyles.set(root, style);

    if (!correctionStylesSuspended) {
        container.appendChild(style);
    }

    return style;

}


// Restore the original marker attribute
function restoreMarker(element, correction) {

    if (!element || !correction) {
        return;
    }

    if (
        element.getAttribute(MARKER_ATTRIBUTE) !==
        correction.token
    ) {
        return;
    }

    if (correction.previousValue === null) {

        element.removeAttribute(MARKER_ATTRIBUTE);

    } else {

        element.setAttribute(
            MARKER_ATTRIBUTE,
            correction.previousValue
        );

    }

}


// Remove disconnected elements from the registry
function pruneDisconnectedElements() {

    corrections.forEach((correction, element) => {

        if (!element.isConnected) {

            restoreMarker(element, correction);

            corrections.delete(element);

        }

    });

}


// Rebuild stylesheets from active corrections
function updateStylesheet() {

    const groupedRules = new Map();

    corrections.forEach((correction, element) => {

        if (!element.isConnected) {
            return;
        }

        if (!groupedRules.has(correction.root)) {
            groupedRules.set(correction.root, []);
        }

        groupedRules.get(correction.root).push(
            correction.css
        );

    });


    correctionStyles.forEach((style, root) => {

        const rules = groupedRules.get(root) || [];

        if (rules.length === 0) {

            style.remove();

            correctionStyles.delete(root);

        } else {

            style.textContent = rules.join("\n");

        }

    });


    groupedRules.forEach((rules, root) => {

        const style = getCorrectionStyle(root);

        if (!style) {
            return;
        }

        style.textContent = rules.join("\n");

        if (!correctionStylesSuspended) {

            const container = getStyleContainer(root);

            if (
                container &&
                !style.isConnected
            ) {
                container.appendChild(style);
            }

        }

    });

}


// Temporarily remove NightShift correction stylesheets
export function suspendCorrectionStyles() {

    if (correctionStylesSuspended) {
        return;
    }

    correctionStylesSuspended = true;

    correctionStyles.forEach(style => {
        style.remove();
    });

}


// Restore NightShift correction stylesheets
export function resumeCorrectionStyles() {

    if (!correctionStylesSuspended) {
        return;
    }

    correctionStylesSuspended = false;

    updateStylesheet();

}


// Apply corrections to eligible issues
function addCorrections(issues) {

    for (const issue of issues) {

        if (!isEligibleIssue(issue)) {
            continue;
        }

        const element = issue.element;

        const root = element.getRootNode();

        if (
            !root ||
            (
                root.nodeType !== Node.DOCUMENT_NODE &&
                root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE
            )
        ) {
            continue;
        }

        const marker = assignMarker(element);

        const css = generateCorrection(
            issue,
            marker.token
        );

        corrections.set(element, {

            token: marker.token,

            previousValue: marker.previousValue,

            root,

            css

        });

    }

}


// Check whether an element belongs to an affected DOM subtree
function isWithinAffectedRoot(element, affectedRoots) {

    let current = element;

    while (current) {

        if (affectedRoots.has(current)) {
            return true;
        }

        if (current.parentElement) {

            current = current.parentElement;

            continue;

        }

        const root = current.getRootNode();

        if (root instanceof ShadowRoot) {
            current = root.host;
        } else {
            break;
        }

    }

    return false;

}


// Full correction or replacement
export function applyCorrections(
    originalIssues = [],
    transformedIssues = [],
    replace = true
) {

    if (
        !Array.isArray(originalIssues) ||
        !Array.isArray(transformedIssues)
    ) {
        return getCorrectionStats();
    }

    if (replace) {

        const transformedElements = new Set(
            transformedIssues
                .map(issue => issue?.element)
                .filter(Boolean)
        );

        correctionStats.darkReaderResolved =
            originalIssues.filter(issue => {

                return (
                    issue?.element &&
                    !transformedElements.has(issue.element)
                );

            }).length;

    }

    pruneDisconnectedElements();

    addCorrections(transformedIssues);

    updateStylesheet();

    correctionStats.nightShiftApplied = corrections.size;

    return getCorrectionStats();

}


// Reconcile corrections within changed DOM regions
export function reconcileCorrections(
    affectedRoots = [],
    currentIssues = []
) {

    if (
        !Array.isArray(affectedRoots) ||
        !Array.isArray(currentIssues)
    ) {
        return getCorrectionStats();
    }

    pruneDisconnectedElements();

    const validRoots = new Set(
        affectedRoots.filter(
            root => root?.nodeType === Node.ELEMENT_NODE
        )
    );

    if (validRoots.size === 0) {

        updateStylesheet();

        correctionStats.nightShiftApplied = corrections.size;

        return getCorrectionStats();

    }

    const affectedIssues = currentIssues.filter(issue => {

        return (
            isEligibleIssue(issue) &&
            isWithinAffectedRoot(
                issue.element,
                validRoots
            )
        );

    });

    addCorrections(affectedIssues);

    updateStylesheet();

    correctionStats.nightShiftApplied = corrections.size;

    return getCorrectionStats();

}


// Remove active corrections without resetting all statistics
function clearActiveCorrections() {

    corrections.forEach((correction, element) => {
        restoreMarker(element, correction);
    });

    corrections.clear();

    correctionStyles.forEach(style => {
        style.remove();
    });

    correctionStyles.clear();

    correctionStats.nightShiftApplied = 0;

    correctionStylesSuspended = false;

}


// Completely clear corrections and statistics
export function clearCorrections() {

    clearActiveCorrections();

    correctionStats.darkReaderResolved = 0;

    correctionStats.nightShiftApplied = 0;

    correctionStats.remainingIssues = 0;

}


// Update the remaining issue count
export function updateRemainingIssues(count) {

    correctionStats.remainingIssues = Math.max(
        0,
        Number(count) || 0
    );

}


// Retrieve correction statistics
export function getCorrectionStats() {

    return {

        darkReaderResolved:
            correctionStats.darkReaderResolved,

        nightShiftApplied:
            correctionStats.nightShiftApplied,

        remainingIssues:
            correctionStats.remainingIssues,

        totalCorrections:
            correctionStats.darkReaderResolved +
            correctionStats.nightShiftApplied

    };

}