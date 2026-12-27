import { useEffect, useRef, useState } from "react";

import {
    DEFAULT_SETTINGS,
    THEMES
} from "./utils/themes";


function App() {
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [status, setStatus] = useState("Loading...");
    const [analysis, setAnalysis] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isReady, setIsReady] = useState(false);

    const tabId = useRef(null);
    const storageKey = useRef(null);

    const settingsRef = useRef(DEFAULT_SETTINGS);
    const timerRef = useRef(null);
    const commitQueueRef = useRef(Promise.resolve());


    // Initialize extension
    useEffect(() => {
        let active = true;

        async function initialize() {
            try {
                const [tab] = await chrome.tabs.query({
                    active: true,
                    currentWindow: true
                });

                if (!tab?.id || !tab.url) {
                    throw new Error("Unsupported page");
                }

                const url = new URL(tab.url);

                if (!["http:", "https:"].includes(url.protocol)) {
                    throw new Error("Unsupported page");
                }

                tabId.current = tab.id;
                storageKey.current = `nightshift:${url.hostname}`;

                const result = await chrome.storage.local.get(
                    storageKey.current
                );

                const savedSettings = {
                    ...DEFAULT_SETTINGS,
                    ...result[storageKey.current]
                };

                if (!active) return;

                settingsRef.current = savedSettings;
                setSettings(savedSettings);

                const applyResponse = await chrome.tabs.sendMessage(
                    tab.id,
                    {
                        type: "APPLY_SETTINGS",
                        settings: savedSettings
                    }
                );

                if (applyResponse?.success === false) {
                    throw new Error("Unable to apply settings");
                }

                const report = await chrome.tabs.sendMessage(tab.id, {
                    type: "ANALYZE_WEBSITE"
                });

                if (!active) return;

                if (report?.error) {
                    throw new Error(report.error);
                }

                setAnalysis(report);
                setStatus("Ready");
                setIsReady(true);

            } catch (error) {
                console.error("Initialization failed:", error);

                if (active) {
                    setStatus("This page is not supported");
                }
            }
        }

        initialize();

        return () => {
            active = false;
            clearTimeout(timerRef.current);
        };
    }, []);


    // Serialize settings updates to prevent out-of-order application
    function commitSettings(newSettings, refreshReport = true) {
        const commit = async () => {
            try {
                if (
                    tabId.current === null ||
                    !storageKey.current
                ) {
                    throw new Error("Extension is not initialized");
                }

                await chrome.storage.local.set({
                    [storageKey.current]: newSettings
                });

                const response = await chrome.tabs.sendMessage(
                    tabId.current,
                    {
                        type: "APPLY_SETTINGS",
                        settings: newSettings
                    }
                );

                if (response?.success === false) {
                    throw new Error("Unable to apply settings");
                }

                if (refreshReport) {
                    const report = await chrome.tabs.sendMessage(
                        tabId.current,
                        {
                            type: "ANALYZE_WEBSITE"
                        }
                    );

                    if (report?.error) {
                        throw new Error(report.error);
                    }

                    setAnalysis(report);
                    setStatus("Settings saved");
                } else {
                    setStatus("Settings applied");
                }

            } catch (error) {
                console.error("Settings update failed:", error);
                setStatus("Unable to update settings");
            }
        };

        commitQueueRef.current = commitQueueRef.current
            .then(commit)
            .catch((error) => {
                console.error("Settings queue failed:", error);
            });

        return commitQueueRef.current;
    }


    // Update settings with optional debounce
    function updateSettings(values, delay = 0) {
        const newSettings = {
            ...settingsRef.current,
            ...values
        };

        settingsRef.current = newSettings;
        setSettings(newSettings);

        clearTimeout(timerRef.current);

        if (delay === 0) {
            commitSettings(newSettings, true);
        } else {
            timerRef.current = setTimeout(() => {
                // Apply and save without repeatedly running full analysis.
                commitSettings(newSettings, false);
            }, delay);
        }
    }


    // Apply the latest slider value and refresh the report once
    function flushSettings() {
        clearTimeout(timerRef.current);

        commitSettings(settingsRef.current, true);
    }


    // Refresh compatibility analysis
    async function refreshAnalysis() {
        if (!isReady || tabId.current === null) return;

        try {
            setIsAnalyzing(true);

            const report = await chrome.tabs.sendMessage(
                tabId.current,
                {
                    type: "ANALYZE_WEBSITE"
                }
            );

            if (report?.error) {
                throw new Error(report.error);
            }

            setAnalysis(report);
            setStatus("Analysis updated");

        } catch (error) {
            console.error("Analysis failed:", error);
            setStatus("Unable to refresh analysis");

        } finally {
            setIsAnalyzing(false);
        }
    }


    // Render a compatibility report
    function renderReport(report, title) {
        if (!report) return null;

        return (
            <div style={{
                padding: "10px",
                background: "#20232b",
                borderRadius: "6px",
                marginBottom: "12px"
            }}>

                <h4>{title}</h4>

                <h2 style={{
                    color: report.compatibilityScore >= 75
                        ? "#7bd88f"
                        : "#ffbd69"
                }}>
                    {report.compatibilityScore}/100
                </h2>

                <p>Status: {report.compatibilityStatus}</p>

                <p>Scanned: {report.scannedElements}</p>

                <p>Detected Issues: {report.detectedIssues}</p>

                <p style={{ color: "#ff6b6b" }}>
                    Critical: {report.critical}
                </p>

                <p style={{ color: "#ffbd69" }}>
                    Warnings: {report.warnings}
                </p>

            </div>
        );
    }


    return (
        <div style={{
            width: "320px",
            padding: "20px",
            background: "#17191f",
            color: "white",
            fontFamily: "Arial",
            boxSizing: "border-box"
        }}>

            <h2>🌙 NightShift</h2>

            <p style={{ color: "#999" }}>
                Intelligent Website Appearance
            </p>


            {/* Toggle */}

            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                margin: "25px 0"
            }}>

                <span>Dark Mode</span>

                <input
                    type="checkbox"
                    checked={settings.enabled}
                    disabled={!isReady}
                    onChange={(e) => updateSettings({
                        enabled: e.target.checked
                    })}
                />

            </div>


            {/* Themes */}

            <h3>Choose Theme</h3>

            <select
                value={settings.preset}
                disabled={!isReady}
                onChange={(e) => updateSettings({
                    preset: e.target.value
                })}
                style={{
                    width: "100%",
                    padding: "10px",
                    background: "#292d36",
                    color: "white",
                    border: "none",
                    borderRadius: "6px"
                }}
            >

                {Object.entries(THEMES).map(([key, theme]) => (
                    <option key={key} value={key}>
                        {theme.name}
                    </option>
                ))}

            </select>


            {/* Brightness */}

            <h3>Brightness: {settings.brightness}%</h3>

            <input
                type="range"
                min="50"
                max="120"
                value={settings.brightness}
                disabled={!isReady}
                onChange={(e) => updateSettings({
                    brightness: Number(e.target.value)
                }, 120)}
                onPointerUp={flushSettings}
                onKeyUp={flushSettings}
                style={{ width: "100%" }}
            />


            {/* Contrast */}

            <h3>Contrast: {settings.contrast}%</h3>

            <input
                type="range"
                min="50"
                max="120"
                value={settings.contrast}
                disabled={!isReady}
                onChange={(e) => updateSettings({
                    contrast: Number(e.target.value)
                }, 120)}
                onPointerUp={flushSettings}
                onKeyUp={flushSettings}
                style={{ width: "100%" }}
            />


            {/* Website Analysis */}

            <div style={{
                marginTop: "25px",
                padding: "12px",
                background: "#292d36",
                borderRadius: "8px"
            }}>

                <h3 style={{ marginTop: 0 }}>
                    Website Compatibility
                </h3>

                {analysis?.original && analysis?.transformed ? (

                    <>

                        {/* Original Website */}

                        {renderReport(
                            analysis.original,
                            "Original Website"
                        )}


                        {/* Transformed Website */}

                        {renderReport(
                            analysis.transformed,
                            "After NightShift"
                        )}


                        {/* Automatic Corrections */}

                        <div style={{
                            padding: "10px",
                            background: "#20232b",
                            borderRadius: "6px",
                            marginBottom: "12px"
                        }}>

                            <h4>Compatibility Improvements</h4>

                            <p style={{ color: "#7bd88f" }}>
                                Dark Reader Resolved: {
                                    analysis.corrections?.darkReaderResolved ?? 0
                                }
                            </p>

                            <p style={{ color: "#7bd88f" }}>
                                NightShift Resolved: {
                                    analysis.corrections?.nightShiftApplied ?? 0
                                }
                            </p>

                            <p style={{ color: "#ffbd69" }}>
                                Remaining Issues: {
                                    analysis.corrections?.remainingIssues ?? 0
                                }
                            </p>

                        </div>


                        {/* Remaining Issues */}

                        <h4>Remaining Compatibility Issues</h4>

                        {analysis.remainingIssues?.length > 0 ? (

                            analysis.remainingIssues.map((issue, index) => (

                                <div key={index} style={{
                                    padding: "8px",
                                    marginBottom: "8px",
                                    background: "#20232b",
                                    borderRadius: "5px",
                                    fontSize: "12px"
                                }}>

                                    <p>{issue.reason}</p>

                                    <p style={{ color: "#aaa" }}>
                                        Type: {issue.type}
                                    </p>

                                    <p style={{
                                        color: issue.severity === "critical"
                                            ? "#ff6b6b"
                                            : "#ffbd69"
                                    }}>
                                        Severity: {issue.severity}
                                    </p>

                                    <p style={{
                                        color: "#888",
                                        wordBreak: "break-all"
                                    }}>
                                        {issue.selector}
                                    </p>

                                </div>

                            ))

                        ) : (

                            <p style={{ color: "#7bd88f" }}>
                                No remaining compatibility issues detected.
                            </p>

                        )}


                        {/* Refresh */}

                        <button
                            onClick={refreshAnalysis}
                            disabled={isAnalyzing || !isReady}
                            style={{
                                width: "100%",
                                padding: "10px",
                                marginTop: "12px",
                                background: "#7c83fd",
                                color: "white",
                                border: "none",
                                borderRadius: "6px",
                                cursor: "pointer"
                            }}
                        >
                            {isAnalyzing
                                ? "Analyzing..."
                                : "Refresh Analysis"}
                        </button>

                    </>

                ) : (

                    <p style={{ color: "#999" }}>
                        Analysis unavailable
                    </p>

                )}

            </div>


            <p style={{
                color: "#999",
                fontSize: "12px",
                marginTop: "20px"
            }}>
                Preferences are saved separately for each website.
            </p>


            <p style={{
                color: "#7bd88f",
                fontSize: "12px"
            }}>
                {status}
            </p>

        </div>
    );
}

export default App;