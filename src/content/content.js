import {
    enable,
    disable,
    isEnabled,
    setFetchMethod
} from "darkreader";

import {
    applyCorrections,
    clearCorrections,
    getCorrectionStats,
    updateRemainingIssues,
    reconcileCorrections,
    suspendCorrectionStyles,
    resumeCorrectionStyles
} from "./corrections/cssCorrectionEngine";

import {
    analyzeWebsite,
    captureOriginalStyles,
    compareAnalyses
} from "./analyzer";

import {
    startDOMMonitoring
} from "./analyzer/domMonitor";

import {
    DEFAULT_SETTINGS,
    getThemeOptions
} from "../utils/themes";


const storageKey = `nightshift:${location.hostname}`;

let originalAnalysis = null;

let currentSettings = { ...DEFAULT_SETTINGS };

let stopObserving = null;


// Utility: wait for a short period
function wait(ms) {

    return new Promise(resolve => {
        setTimeout(resolve, ms);
    });

}


// Remove DOM references before sending reports through Chrome messaging
function sanitizeIssue(issue) {

    if (!issue) return null;

    const {
        element,
        root,
        ...publicIssue
    } = issue;

    return publicIssue;

}


// Create a serializable analysis report
function createPublicAnalysis(analysis) {

    if (!analysis) return null;

    const {
        allIssues,
        elements,
        ...summary
    } = analysis;

    return {
        ...summary,

        elements: (elements || [])
            .map(sanitizeIssue)
            .filter(Boolean)
    };

}


// Custom fetch method for Dark Reader
setFetchMethod(async (url) => {

    const result = await new Promise((resolve, reject) => {

        chrome.runtime.sendMessage(
            {
                type: "FETCH_RESOURCE",
                url
            },
            (response) => {

                const error = chrome.runtime.lastError;

                if (error) {
                    reject(new Error(error.message));
                    return;
                }

                if (!response) {
                    reject(
                        new Error("Background returned an empty response")
                    );
                    return;
                }

                resolve(response);

            }
        );

    });


    if (!result || !result.success) {

        throw new Error(
            typeof result?.error === "string"
                ? result.error
                : JSON.stringify(result) || "Unknown fetch failure"
        );

    }


    const noBodyStatuses = [
        204,
        205,
        304
    ];

    const body = noBodyStatuses.includes(result.status)
        ? null
        : result.body;


    return new Response(body, {
        status: result.status,
        headers: result.headers
    });

});


// Apply NightShift settings
function applySettings(settings = {}) {

    currentSettings = {
        ...DEFAULT_SETTINGS,
        ...currentSettings,
        ...settings
    };


    try {

        if (currentSettings.enabled) {

            const options = getThemeOptions(
                currentSettings
            );

            enable(options, {});

        } else {

            disable();

            clearCorrections();

        }


        return {
            success: true,
            darkModeEnabled: isEnabled()
        };

    } catch (error) {

        return {
            success: false,
            error: error.message,
            darkModeEnabled: isEnabled()
        };

    }

}


// Start DOM monitoring
function startMonitoring() {

    if (stopObserving) {
        return;
    }


    stopObserving = startDOMMonitoring(

        analyzeWebsite,

        report => {

            if (!isEnabled()) {
                return;
            }


            reconcileCorrections(
                report.affectedRoots || [],
                report.unresolvedIssues || report.allIssues || []
            );

        }

    );

}


// Initialize NightShift
async function initialize() {

    try {

        const result = await chrome.storage.local.get(
            storageKey
        );

        currentSettings = {
            ...DEFAULT_SETTINGS,
            ...result[storageKey]
        };


        // Capture original website styles before Dark Reader
        captureOriginalStyles(document.body);


        originalAnalysis = analyzeWebsite(
            document.body,
            { styleSource: "original" }
        );


        // Start monitoring before enabling Dark Reader
        startMonitoring();


        // Apply saved settings after monitoring starts
        const settingsResult = applySettings(
            currentSettings
        );


        if (!settingsResult.success) {

            throw new Error(
                "Failed to apply saved NightShift settings"
            );

        }


        return true;

    } catch (error) {

        return false;

    }

}


// Initialize once
const initializationPromise = initialize();


// Perform complete compatibility analysis
async function performAnalysis() {

    await wait(150);


    // Refresh original analysis using preserved snapshots
    originalAnalysis = analyzeWebsite(
        document.body,
        { styleSource: "original" }
    );


    let transformedAnalysis;


    // Measure Dark Reader independently of NightShift corrections.
    // The suspension and restoration happen synchronously,
    // before the browser gets an opportunity to paint.
    suspendCorrectionStyles();

    try {

        transformedAnalysis = analyzeWebsite(
            document.body,
            { styleSource: "current" }
        );

    } finally {

        // Always restore NightShift correction styles.
        resumeCorrectionStyles();

    }


    // Compare original website issues with Dark Reader results
    const comparison = compareAnalyses(
        originalAnalysis,
        transformedAnalysis
    );


    // Apply NightShift corrections only to unresolved issues
    if (isEnabled()) {

        applyCorrections(
            originalAnalysis.allIssues || [],
            comparison.unresolvedIssues || []
        );

    } else {

        clearCorrections();

    }


    // Allow correction styles to take effect
    await wait(150);


    // Analyze the final corrected website
    const correctedAnalysis = analyzeWebsite(
        document.body,
        { styleSource: "current" }
    );


    // Determine which issues remain after both systems
    const finalComparison = compareAnalyses(
        originalAnalysis,
        correctedAnalysis
    );


    updateRemainingIssues(
        finalComparison.unresolvedIssues.length
    );


    // Prepare serializable reports
    const report = {

        success: true,

        original: createPublicAnalysis(
            originalAnalysis
        ),

        transformed: createPublicAnalysis(
            transformedAnalysis
        ),

        darkReaderResolved:
            comparison.darkReaderResolved,

        nightShiftApplied:
            getCorrectionStats().nightShiftApplied,

        remainingIssues: (
            finalComparison.unresolvedIssues || []
        )
            .slice(0, 30)
            .map(sanitizeIssue)
            .filter(Boolean),

        corrections: getCorrectionStats()

    };


    return report;

}


// Handle popup messages
chrome.runtime.onMessage.addListener(
    (message, sender, sendResponse) => {

        if (!message || !message.type) {
            return;
        }


        // Get current dark-mode status
        if (message.type === "GET_STATUS") {

            initializationPromise.then(initialized => {

                sendResponse({

                    success: initialized,

                    darkModeEnabled: initialized
                        ? isEnabled()
                        : false

                });

            }).catch(error => {

                sendResponse({

                    success: false,

                    error: error.message,

                    darkModeEnabled: false

                });

            });

            return true;

        }


        // Apply updated popup settings
        if (message.type === "APPLY_SETTINGS") {

            initializationPromise.then(initialized => {

                if (!initialized) {

                    sendResponse({

                        success: false,

                        error: "NightShift initialization failed"

                    });

                    return;

                }


                const result = applySettings(
                    message.settings || {}
                );


                sendResponse(result);

            }).catch(error => {

                sendResponse({

                    success: false,

                    error: error.message

                });

            });

            return true;

        }


        // Analyze website compatibility
        if (message.type === "ANALYZE_WEBSITE") {

            initializationPromise.then(async initialized => {

                if (!initialized) {

                    sendResponse({

                        success: false,

                        error: "NightShift initialization failed"

                    });

                    return;

                }


                try {

                    const report = await performAnalysis();

                    sendResponse(report);

                } catch (error) {

                    sendResponse({

                        success: false,

                        error: error.message

                    });

                }

            }).catch(error => {

                sendResponse({

                    success: false,

                    error: error.message

                });

            });

            return true;

        }

    }

);