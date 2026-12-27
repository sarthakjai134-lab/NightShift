
import {
    calculateCompatibilityScore
} from "./compatibility";

import {
    captureOriginalStyles,
    compareAnalyses
} from "../analyzer.js";


export function startDOMMonitoring(analyzeWebsite, callback) {

    const observers = new Map();

    const addedElements = new Set();
    const modifiedElements = new Set();

    let removedElements = 0;

    let debounceTimer = null;
    let pendingTask = null;
    let taskType = null;

    let isProcessing = false;
    let isActive = true;
    let generation = 0;

    const DEBOUNCE_TIME = 500;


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


    // Check whether an element should be monitored
    function isRelevantElement(element) {

        if (
            !element ||
            element.nodeType !== Node.ELEMENT_NODE
        ) {
            return false;
        }

        if (
            element.tagName === "STYLE" ||
            element.tagName === "SCRIPT" ||
            element.tagName === "LINK" ||
            element.tagName === "META" ||
            element.tagName === "NOSCRIPT"
        ) {
            return false;
        }

        if (isNightShiftInternal(element)) {
            return false;
        }

        return true;

    }


    // Collect elements belonging to a DOM root
    function getRootElements(root) {

        if (!root) return [];

        if (root.nodeType === Node.ELEMENT_NODE) {

            return [
                root,
                ...root.querySelectorAll("*")
            ];

        }

        return [
            ...root.querySelectorAll("*")
        ];

    }


    // Observe an individual DOM root
    function observeRoot(root) {

        if (
            !isActive ||
            observers.has(root)
        ) {
            return;
        }

        const observer = new MutationObserver(mutations => {

            if (!isActive) return;

            for (const mutation of mutations) {

                if (mutation.type === "childList") {

                    for (const node of mutation.removedNodes) {

                        if (isRelevantElement(node)) {
                            removedElements++;
                        }

                    }

                    for (const node of mutation.addedNodes) {

                        if (!isRelevantElement(node)) {
                            continue;
                        }

                        // Capture original styling immediately.
                        // Do not defer this until the analysis batch.
                        captureOriginalStyles(node);

                        addedElements.add(node);

                        // Discover newly inserted Shadow DOM
                        discoverAndObserve(node);

                    }

                }


                if (mutation.type === "attributes") {

                    if (isRelevantElement(mutation.target)) {
                        modifiedElements.add(mutation.target);
                    }

                }

            }

            scheduleProcessing();

        });


        observer.observe(root, {

            childList: true,

            subtree: true,

            attributes: true,

            attributeFilter: [
                "class",
                "style",
                "hidden"
            ]

        });


        observers.set(root, observer);

    }


    // Discover and observe accessible open Shadow DOM roots
    function discoverAndObserve(root) {

        const elements = getRootElements(root);

        for (const element of elements) {

            if (element.shadowRoot) {

                observeRoot(element.shadowRoot);

                discoverAndObserve(element.shadowRoot);

            }

        }

    }


    // Remove observers belonging to disconnected DOM roots
    function pruneDisconnectedObservers() {

        for (const [root, observer] of observers) {

            const disconnected =
                root !== document.body &&
                (
                    root.nodeType === Node.ELEMENT_NODE
                        ? !root.isConnected
                        : root.host && !root.host.isConnected
                );

            if (disconnected) {

                observer.disconnect();

                observers.delete(root);

            }

        }

    }


    // Connect observers to the document and Shadow DOM
    function connectObserver() {

        if (
            !isActive ||
            !document.body
        ) {
            return;
        }

        pruneDisconnectedObservers();

        observeRoot(document.body);

        discoverAndObserve(document.body);

        console.log(
            "NightShift: DOM Observers Connected",
            observers.size
        );

    }


    // Cancel scheduled processing
    function cancelPendingProcessing() {

        clearTimeout(debounceTimer);

        debounceTimer = null;

        if (pendingTask !== null) {

            if (taskType === "idle") {

                if (window.cancelIdleCallback) {
                    window.cancelIdleCallback(pendingTask);
                }

            } else if (taskType === "timeout") {

                clearTimeout(pendingTask);

            }

        }

        pendingTask = null;
        taskType = null;

    }


    // Disconnect all observers
    function disconnectObserver() {

        observers.forEach(observer => {
            observer.disconnect();
        });

        observers.clear();

        cancelPendingProcessing();

        addedElements.clear();
        modifiedElements.clear();

        removedElements = 0;

        // Invalidate callbacks already scheduled
        generation++;

        isProcessing = false;

        console.log(
            "NightShift: DOM Observers Disconnected"
        );

    }


    // Schedule mutation processing
    function scheduleProcessing() {

        if (
            debounceTimer !== null ||
            isProcessing ||
            !isActive
        ) {
            return;
        }

        debounceTimer = setTimeout(() => {

            debounceTimer = null;

            processMutations();

        }, DEBOUNCE_TIME);

    }


    // Schedule the next processing batch
    function scheduleNextBatch(task, currentGeneration) {

        if (
            !isActive ||
            currentGeneration !== generation
        ) {
            return;
        }

        if ("requestIdleCallback" in window) {

            taskType = "idle";

            pendingTask = window.requestIdleCallback(
                () => {

                    pendingTask = null;
                    taskType = null;

                    task();

                },
                {
                    timeout: 1000
                }
            );

        } else {

            taskType = "timeout";

            pendingTask = setTimeout(() => {

                pendingTask = null;
                taskType = null;

                task();

            }, 0);

        }

    }


    // Remove nested elements from the scan queue
    function filterNestedElements(elements) {

        const elementSet = new Set(elements);

        return elements.filter(element => {

            if (!element.isConnected) {
                return false;
            }

            let parent = element.parentElement;

            while (parent) {

                if (elementSet.has(parent)) {
                    return false;
                }

                parent = parent.parentElement;

            }

            return true;

        });

    }


    // Complete the current processing cycle
    function finishProcessing(currentGeneration) {

        if (
            !isActive ||
            currentGeneration !== generation
        ) {
            return;
        }

        isProcessing = false;

        pendingTask = null;
        taskType = null;

        pruneDisconnectedObservers();

        // Process changes received during this cycle
        if (
            addedElements.size > 0 ||
            modifiedElements.size > 0 ||
            removedElements > 0
        ) {
            scheduleProcessing();
        }

    }


    // Process collected DOM mutations
    function processMutations() {

        if (
            isProcessing ||
            !isActive
        ) {
            return;
        }

        isProcessing = true;

        const currentGeneration = generation;

        const addedCount = addedElements.size;
        const modifiedCount = modifiedElements.size;
        const removedCount = removedElements;

        const elementsToScan = new Set([
            ...addedElements,
            ...modifiedElements
        ]);

        addedElements.clear();
        modifiedElements.clear();

        removedElements = 0;


        const filteredElements = filterNestedElements(
            [...elementsToScan]
        );


        let index = 0;

        let totalScanned = 0;

        let critical = 0;
        let warnings = 0;

        let darkReaderResolved = 0;

        const allIssues = [];

        const affectedRoots = [];


        // Process one subtree per scheduled batch
        function processBatch() {

            if (
                !isActive ||
                currentGeneration !== generation
            ) {
                return;
            }

            try {

                if (index < filteredElements.length) {

                    const element = filteredElements[index++];

                    if (element.isConnected) {

                        try {

                            // Analyze the original styling
                            const originalReport = analyzeWebsite(
                                element,
                                { styleSource: "original" }
                            );


                            // Analyze the current styling after Dark Reader
                            const transformedReport = analyzeWebsite(
                                element,
                                { styleSource: "current" }
                            );


                            if (
                                originalReport &&
                                transformedReport
                            ) {

                                affectedRoots.push(element);

                                totalScanned +=
                                    transformedReport.scannedElements || 0;


                                // Compare both analyses
                                const comparison = compareAnalyses(
                                    originalReport,
                                    transformedReport
                                );


                                const unresolvedIssues =
                                    comparison.unresolvedIssues || [];


                                darkReaderResolved +=
                                    comparison.darkReaderResolved || 0;


                                critical += unresolvedIssues.filter(
                                    issue =>
                                        issue.severity === "critical"
                                ).length;


                                warnings += unresolvedIssues.filter(
                                    issue =>
                                        issue.severity === "warning"
                                ).length;


                                allIssues.push(
                                    ...unresolvedIssues
                                );

                            }

                        } catch (error) {

                            console.warn(
                                "NightShift: Subtree analysis failed",
                                error
                            );

                        }

                    }

                }


                // Continue in another idle period
                if (index < filteredElements.length) {

                    scheduleNextBatch(
                        processBatch,
                        currentGeneration
                    );

                    return;

                }


                // Calculate compatibility using unresolved issues
                const compatibility = calculateCompatibilityScore(
                    totalScanned,
                    critical,
                    warnings
                );


                // Generate incremental report
                if (
                    affectedRoots.length > 0 ||
                    removedCount > 0
                ) {

                    const report = {

                        url: location.href,

                        analysisScope: "incremental",

                        addedElements: addedCount,

                        modifiedElements: modifiedCount,

                        removedElements: removedCount,

                        scannedElements: totalScanned,

                        detectedIssues: allIssues.length,

                        critical,

                        warnings,

                        darkReaderResolved,

                        compatibilityScore: compatibility.score,

                        compatibilityStatus: compatibility.status,

                        elements: allIssues.slice(0, 30),

                        allIssues,

                        // Issues before NightShift corrections
                        unresolvedIssues: allIssues,

                        // Internal DOM references for correction reconciliation
                        affectedRoots

                    };


                    console.log(
                        "NightShift: Incremental Analysis Complete",
                        report
                    );


                    try {

                        callback(report);

                    } catch (error) {

                        console.error(
                            "NightShift: Analysis callback failed",
                            error
                        );

                    }

                }

            } catch (error) {

                console.error(
                    "NightShift: Mutation processing failed",
                    error
                );

            }

            finishProcessing(currentGeneration);

        }


        // Start processing
        processBatch();

    }


    // Handle page restoration
    function handlePageShow() {

        if (isActive) return;

        isActive = true;

        connectObserver();

    }


    // Handle page navigation
    function handlePageHide() {

        if (!isActive) return;

        isActive = false;

        disconnectObserver();

    }


    // Initial connection
    connectObserver();


    window.addEventListener(
        "pageshow",
        handlePageShow
    );


    window.addEventListener(
        "pagehide",
        handlePageHide
    );


    // Cleanup function
    return function stopDOMMonitoring() {

        isActive = false;

        disconnectObserver();

        window.removeEventListener(
            "pageshow",
            handlePageShow
        );

        window.removeEventListener(
            "pagehide",
            handlePageHide
        );

    };

}
