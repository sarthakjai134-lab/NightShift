import {
    calculateCompatibilityScore
} from "./compatibility";

export function startDOMMonitoring(analyzeWebsite, callback) {
    let timeout = null;
    let isObserving = false;

    const addedElements = new Set();
    const modifiedElements = new Set();

    let removedElements = 0;

    function processMutations() {
        const elementsToScan = new Set(addedElements);

        modifiedElements.forEach((element) => {
            if (!addedElements.has(element)) {
                elementsToScan.add(element);
            }
        });

        const filteredElements = [...elementsToScan].filter((element) => {
            let parent = element.parentElement;

            while (parent) {
                if (elementsToScan.has(parent)) {
                    return false;
                }

                parent = parent.parentElement;
            }

            return true;
        });

        let totalScanned = 0;
        let totalIssues = 0;
        let critical = 0;
        let warnings = 0;

        const allIssues = [];

        filteredElements.forEach((element) => {
            if (!element.isConnected) return;

            const report = analyzeWebsite(element);

            totalScanned += report.scannedElements;
            totalIssues += report.detectedIssues;
            critical += report.critical;
            warnings += report.warnings;

            allIssues.push(...report.elements);
        });

        if (totalScanned > 0 || removedElements > 0) {
            const compatibility = calculateCompatibilityScore(
                totalScanned,
                critical,
                warnings
            );

            const report = {
                url: location.href,
                analysisScope: "incremental",
                addedElements: addedElements.size,
                modifiedElements: modifiedElements.size,
                removedElements,
                scannedElements: totalScanned,
                detectedIssues: totalIssues,
                critical,
                warnings,
                compatibilityScore: compatibility.score,
                compatibilityStatus: compatibility.status,
                elements: allIssues.slice(0, 30)
            };

            console.log("NightShift: Incremental Analysis Complete");
            callback(report);
        }

        addedElements.clear();
        modifiedElements.clear();
        removedElements = 0;
    }

    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.type === "childList") {
                mutation.removedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        removedElements++;
                    }
                });

                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        addedElements.add(node);
                    }
                });
            }

            if (mutation.type === "attributes") {
                if (mutation.target.nodeType === Node.ELEMENT_NODE) {
                    modifiedElements.add(mutation.target);
                }
            }
        });

        clearTimeout(timeout);
        timeout = setTimeout(processMutations, 500);
    });

    function connectObserver() {
        if (isObserving || !document.body) return;

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["class", "style", "hidden"]
        });

        isObserving = true;
        console.log("NightShift: DOM Observer Connected");
    }

    function disconnectObserver() {
        if (!isObserving) return;

        observer.disconnect();
        isObserving = false;

        clearTimeout(timeout);

        addedElements.clear();
        modifiedElements.clear();
        removedElements = 0;

        console.log("NightShift: DOM Observer Disconnected");
    }

    function handlePageShow() {
        connectObserver();
    }

    function handlePageHide() {
        disconnectObserver();
    }

    connectObserver();

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("pagehide", handlePageHide);

    return function stopDOMMonitoring() {
        disconnectObserver();

        window.removeEventListener("pageshow", handlePageShow);
        window.removeEventListener("pagehide", handlePageHide);
    };
}
