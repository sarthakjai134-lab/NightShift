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
    calculateCompatibilityScore,
    detectCompatibilityIssue
} from "./analyzer/compatibility";


const MAX_ELEMENTS = 2500;

// Preserve original website styles independently of Dark Reader.
const originalStyleSnapshots = new WeakMap();


// Collect elements belonging to a DOM root
function getRootElements(root) {

    if (!root) return [];

    if (root.nodeType === Node.ELEMENT_NODE) {
        return [
            root,
            ...root.querySelectorAll("*")
        ];
    }

    if (
        root.nodeType === Node.DOCUMENT_NODE ||
        root.nodeType === Node.DOCUMENT_FRAGMENT_NODE
    ) {
        return [
            ...root.querySelectorAll("*")
        ];
    }

    return [];

}


// Discover accessible open Shadow DOM roots
function discoverShadowRoots(root) {

    const shadowRoots = [];
    const visited = new Set();

    function scan(container) {

        const elements = getRootElements(container);

        for (const element of elements) {

            if (
                element.shadowRoot &&
                !visited.has(element.shadowRoot)
            ) {
                visited.add(element.shadowRoot);

                shadowRoots.push(element.shadowRoot);

                scan(element.shadowRoot);
            }
        }
    }

    scan(root);

    return shadowRoots;

}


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


// Check whether an element is suitable for analysis
function isVisibleElement(element) {

    if (
        !element ||
        element.nodeType !== Node.ELEMENT_NODE
    ) {
        return false;
    }

    if (
        [
            "SCRIPT",
            "STYLE",
            "LINK",
            "META",
            "NOSCRIPT"
        ].includes(element.tagName)
    ) {
        return false;
    }

    if (isNightShiftInternal(element)) {
        return false;
    }

    const style = getComputedStyle(element);

    if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity) === 0
    ) {
        return false;
    }

    const rect = element.getBoundingClientRect();

    return (
        rect.width >= 40 &&
        rect.height >= 25
    );

}


// Prioritize NightShift test elements without excluding normal elements
function prioritizeElements(elements) {

    const priorityElements = [];
    const normalElements = [];

    for (const element of elements) {

        if (element.id?.startsWith("nightshift-")) {
            priorityElements.push(element);
        } else {
            normalElements.push(element);
        }
    }

    return [
        ...priorityElements,
        ...normalElements
    ];

}


// Capture original computed styles before Dark Reader transforms them
export function captureOriginalStyles(root = document.body) {

    if (!root) return 0;

    const shadowRoots = discoverShadowRoots(root);

    const scopes = [
        root,
        ...shadowRoots
    ];

    const scopeElements = scopes.map(scope => {
        return prioritizeElements(
            getRootElements(scope)
        );
    });

    const visited = new Set();

    let index = 0;
    let captured = 0;
    let hasElements = true;

    while (
        captured < MAX_ELEMENTS &&
        hasElements
    ) {

        hasElements = false;

        for (const elements of scopeElements) {

            if (captured >= MAX_ELEMENTS) {
                break;
            }

            if (index >= elements.length) {
                continue;
            }

            hasElements = true;

            const element = elements[index];

            if (
                !element ||
                visited.has(element)
            ) {
                continue;
            }

            visited.add(element);

            // Never overwrite the original snapshot.
            // Dark Reader may already have transformed this element.
            if (originalStyleSnapshots.has(element)) {
                continue;
            }

            if (!isVisibleElement(element)) {
                continue;
            }

            const style = getComputedStyle(element);

            originalStyleSnapshots.set(element, {

                backgroundColor: style.backgroundColor,

                color: style.color,

                capturedAt: performance.now()

            });

            captured++;

        }

        index++;

    }

    return captured;

}


// Analyze a website or a specific DOM subtree
export function analyzeWebsite(
    root = document.body,
    options = {}
) {

    const issues = [];

    let scannedElements = 0;

    const styleSource = options.styleSource || "current";

    if (!root) {

        const compatibility = calculateCompatibilityScore(
            0,
            0,
            0
        );

        return {

            url: location.href,

            analysisScope: "full",

            scannedElements: 0,

            detectedIssues: 0,

            critical: 0,

            warnings: 0,

            compatibilityScore: compatibility.score,

            compatibilityStatus: compatibility.status,

            elements: [],

            allIssues: []

        };

    }


    const shadowRoots = discoverShadowRoots(root);

    const scopes = [
        root,
        ...shadowRoots
    ];

    const scopeElements = scopes.map(scope => {
        return prioritizeElements(
            getRootElements(scope)
        );
    });

    const visitedElements = new Set();

    let index = 0;

    let hasElements = true;


    while (
        scannedElements < MAX_ELEMENTS &&
        hasElements
    ) {

        hasElements = false;

        for (const elements of scopeElements) {

            if (scannedElements >= MAX_ELEMENTS) {
                break;
            }

            if (index >= elements.length) {
                continue;
            }

            hasElements = true;

            const element = elements[index];

            if (
                !element ||
                visitedElements.has(element)
            ) {
                continue;
            }

            visitedElements.add(element);

            if (!isVisibleElement(element)) {
                continue;
            }

            scannedElements++;

            // Read current computed styles.
            const currentStyle = getComputedStyle(element);

            // Select the appropriate style source.
            const originalSnapshot =
                originalStyleSnapshots.get(element);

            const selectedStyle =
                styleSource === "original" && originalSnapshot
                    ? originalSnapshot
                    : currentStyle;

            const background = parseColor(
                selectedStyle.backgroundColor
            );

            const textColor = parseColor(
                selectedStyle.color
            );

            if (!background || !textColor) {
                continue;
            }

            // Transparent backgrounds are not independently
            // treated as compatibility problems.
            if (background.a < 0.1) {
                continue;
            }

            const luminance = getLuminance(background);

            const contrast = getContrastRatio(
                background,
                textColor
            );

            const type = classifyElement(element);

            const detectedIssue = detectCompatibilityIssue(
                type,
                luminance,
                contrast
            );

            if (!detectedIssue) {
                continue;
            }

            const rect = element.getBoundingClientRect();

            issues.push({

                tag: element.tagName.toLowerCase(),

                type,

                severity: detectedIssue.severity,

                reason: detectedIssue.reason,

                id: element.id || null,

                selector: getElementSelector(element),

                className:
                    typeof element.className === "string"
                        ? element.className.slice(0, 150)
                        : null,

                // Colors used to detect the compatibility issue.
                background: selectedStyle.backgroundColor,

                textColor: selectedStyle.color,

                // Actual currently rendered colors.
                currentBackground: currentStyle.backgroundColor,

                currentTextColor: currentStyle.color,

                luminance: Number(
                    luminance.toFixed(3)
                ),

                contrastRatio: Number(
                    contrast.toFixed(2)
                ),

                width: Math.round(rect.width),

                height: Math.round(rect.height),

                styleSource,

                originalSnapshotAvailable: Boolean(
                    originalSnapshot
                ),

                element,

                root: element.getRootNode()

            });

        }

        index++;

    }


    const critical = issues.filter(
        issue => issue.severity === "critical"
    ).length;

    const warnings = issues.filter(
        issue => issue.severity === "warning"
    ).length;

    const compatibility = calculateCompatibilityScore(
        scannedElements,
        critical,
        warnings
    );


    return {

        url: location.href,

        analysisScope: root === document.body
            ? "full"
            : "incremental",

        scannedElements,

        detectedIssues: issues.length,

        critical,

        warnings,

        compatibilityScore: compatibility.score,

        compatibilityStatus: compatibility.status,

        elements: issues.slice(0, 30),

        allIssues: issues

    };

}


// Compare original website issues with transformed issues
export function compareAnalyses(
    originalAnalysis,
    transformedAnalysis
) {

    const originalIssues =
        originalAnalysis?.allIssues || [];

    const transformedIssues =
        transformedAnalysis?.allIssues || [];

    const transformedElements = new Map();

    for (const issue of transformedIssues) {

        if (issue.element) {
            transformedElements.set(
                issue.element,
                issue
            );
        }

    }

    const unresolvedIssues = [];

    let darkReaderResolved = 0;

    for (const originalIssue of originalIssues) {

        const element = originalIssue.element;

        if (!element) {
            continue;
        }

        const transformedIssue =
            transformedElements.get(element);

        if (transformedIssue) {

            unresolvedIssues.push(transformedIssue);

        } else {

            darkReaderResolved++;

        }

    }

    return {

        darkReaderResolved,

        unresolvedIssues,

        originalIssueCount: originalIssues.length,

        transformedIssueCount: transformedIssues.length

    };

}