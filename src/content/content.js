import {
    enable,
    disable,
    isEnabled,
    setFetchMethod,
    exportGeneratedCSS
} from "darkreader";
import {
    analyzeWebsite
} from "./analyzer";
import {
    startDOMMonitoring
} from "./analyzer/domMonitor";
import {
    DEFAULT_SETTINGS,
    getThemeOptions
} from "../utils/themes";


const storageKey = `nightshift:${location.hostname}`;


// Custom fetch method
setFetchMethod(async (url) => {

    const result = await chrome.runtime.sendMessage({
        type: "FETCH_RESOURCE",
        url: url
    });

    if (!result || !result.success) {

        console.error("NightShift fetch failed:", {
            url,
            error: result?.error
        });

        throw new Error(result?.error || "Failed to fetch resource");
    }

    return new Response(result.body, {
        status: result.status,
        headers: result.headers
    });

});


// Apply settings
function applySettings(settings) {

    console.log("NightShift: Received settings", settings);

    try {

        if (settings.enabled) {

            const options = getThemeOptions(settings);
            console.log("NightShift: Applying theme", options);
            enable(options, {});

        } else {
            disable();
        }

        console.log("NightShift: Dark Reader enabled:", isEnabled());

        return {
            success: true,
            darkModeEnabled: isEnabled()
        };
    } catch (error) {
        console.error("NightShift theme error:", error);
        return {
            success: false,
            error: error.message,
            darkModeEnabled: isEnabled()
        };

    }
}


// Load saved settings
chrome.storage.local.get(storageKey).then((result) => {

    const settings = {
        ...DEFAULT_SETTINGS,
        ...result[storageKey]
    };

    applySettings(settings);
    console.log("NightShift Analysis:", analyzeWebsite());

    const stopObserving = startDOMMonitoring(analyzeWebsite, (report) => {
    console.log("NightShift Updated Analysis:", report);
});
    
    
    

});


// Listen for popup messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.type === "GET_STATUS") {

        sendResponse({
            darkModeEnabled: isEnabled()
        });

        return;
    }

    if (message.type === "APPLY_SETTINGS") {

        const result = applySettings(message.settings);

        sendResponse(result);

    }

    if (message.type === "ANALYZE_WEBSITE") {
    const report = analyzeWebsite();

    console.log("FULL ANALYSIS REPORT:", {
        critical: report.critical,
        warnings: report.warnings,
        testElement: report.elements.filter(
            el => el.selector === "#nightshift-issue-test"
        )
    });

    sendResponse(report);
}

});