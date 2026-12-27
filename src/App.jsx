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

    const tabId = useRef(null);
    const storageKey = useRef(null);

    const settingsRef = useRef(DEFAULT_SETTINGS);
    const timerRef = useRef(null);


    // Initialize extension
    useEffect(() => {

        async function initialize() {

            try {

                const [tab] = await chrome.tabs.query({
                    active: true,
                    currentWindow: true
                });

                if (!tab.id || !tab.url) {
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

                settingsRef.current = savedSettings;

                setSettings(savedSettings);

                await chrome.tabs.sendMessage(tab.id, {
                    type: "APPLY_SETTINGS",
                    settings: savedSettings
                });
                const report = await chrome.tabs.sendMessage(tab.id, {
                    type: "ANALYZE_WEBSITE"
                });

                setAnalysis(report);

                setStatus("Ready");

            } catch (error) {

                console.error(error);

                setStatus("This page is not supported");

            }

        }

        initialize();

        return () => {
            clearTimeout(timerRef.current);
        };

    }, []);


    // Save and apply settings
    async function commitSettings(newSettings) {

        try {

            await chrome.storage.local.set({
                [storageKey.current]: newSettings
            });

            await chrome.tabs.sendMessage(tabId.current, {
                type: "APPLY_SETTINGS",
                settings: newSettings
            });

            setStatus("Settings saved");

        } catch (error) {

            console.error(error);

            setStatus("Unable to update settings");

        }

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

            commitSettings(newSettings);

        } else {

            timerRef.current = setTimeout(() => {
                commitSettings(newSettings);
            }, delay);

        }

    }


    // Immediately apply the latest slider value
    function flushSettings() {

        clearTimeout(timerRef.current);

        commitSettings(settingsRef.current);

    }
    async function refreshAnalysis() {
        try {
            setIsAnalyzing(true);

            const report = await chrome.tabs.sendMessage(tabId.current, {
                type: "ANALYZE_WEBSITE"
            });

            setAnalysis(report);
        } catch (error) {
            console.error("Analysis failed:", error);
            setStatus("Unable to refresh analysis");
        } finally {
            setIsAnalyzing(false);
        }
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
                    onChange={(e) => updateSettings({
                        enabled: e.target.checked
                    })}
                />

            </div>


            {/* Themes */}

            <h3>Choose Theme</h3>

            <select
                value={settings.preset}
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

                {analysis ? (
                    <>
                        <h2 style={{
                            color: analysis.compatibilityScore >= 75
                                ? "#7bd88f"
                                : "#ffbd69"
                        }}>
                            {analysis.compatibilityScore}/100
                        </h2>

                        <p>
                            Status: {analysis.compatibilityStatus}
                        </p>

                        <p>
                            Scanned: {analysis.scannedElements}
                        </p>

                        <p>
                            Detected Issues: {analysis.detectedIssues}
                        </p>

                        <p style={{ color: "#ff6b6b" }}>
                            Critical: {analysis.critical}
                        </p>

                        <p style={{ color: "#ffbd69" }}>
                            Warnings: {analysis.warnings}
                        </p>
                        {analysis.elements?.length > 0 && (
                            <div style={{
                                marginTop: "15px",
                                borderTop: "1px solid #444",
                                paddingTop: "10px",
                                textAlign: "left"
                            }}>
                                <h4>Detected Issues</h4>

                                {analysis.elements.map((issue, index) => (
                                    <div key={index} style={{
                                        padding: "8px",
                                        marginBottom: "8px",
                                        background: "#20232b",
                                        borderRadius: "5px",
                                        fontSize: "12px"
                                    }}>
                                        <p>
                                            {issue.reason}
                                        </p>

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

                                        <p style={{ color: "#888", wordBreak: "break-all" }}>
                                            {issue.selector}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <button
                            onClick={refreshAnalysis}
                            disabled={isAnalyzing}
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
                            {isAnalyzing ? "Analyzing..." : "Refresh Analysis"}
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