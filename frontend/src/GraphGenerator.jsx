import React, { useState } from "react";
import axios from "axios";
import "./GraphGenerator.css";

const API_URL = import.meta.env.VITE_API_URL || "https://data-to-graph-backend.onrender.com";

const getDeviceId = () => {
    let deviceId = localStorage.getItem("device_id");
    if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("device_id", deviceId);
    }
    return deviceId;
};

const GraphGenerator = ({ selectedXAxis, selectedYAxis, selectedPresets }) => {
    const [plotUrl, setPlotUrl] = useState("");
    const [title, setTitle] = useState("");
    const [plotTitle, setPlotTitle] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleGenerateClick = async () => {
        if (!selectedXAxis) {
            setErrorMessage("Please select an X-Axis column.");
            return;
        }
        if (!selectedYAxis || selectedYAxis.length === 0) {
            setErrorMessage("Please select at least one Y-Axis column.");
            return;
        }

        setErrorMessage("");
        setLoading(true);

        try {
            const currentDeviceId = getDeviceId();
            const activeColumns = new Set([selectedXAxis, ...selectedYAxis]);
            const columnPresets = {};
            for (const col of activeColumns) {
                if (selectedPresets[col] !== undefined && selectedPresets[col] !== "") {
                    columnPresets[col] = selectedPresets[col];
                }
            }

            const trimmedTitle = title.trim();
            const response = await axios.post(`${API_URL}/generate_graph`, {
                x_column: selectedXAxis,
                y_columns: selectedYAxis,
                column_presets: columnPresets,
                device_id: currentDeviceId,
                title: trimmedTitle,
            });

            setPlotUrl(response.data.plot);
            setPlotTitle(trimmedTitle);
        } catch (err) {
            console.error("Error generating graph:", err);
            setErrorMessage(err.response?.data?.error || "Failed to generate graph.");
        } finally {
            setLoading(false);
        }
    };

    const downloadFilename = plotTitle
        ? `${plotTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "engineering-graph"}.png`
        : "engineering-graph.png";

    return (
        <section className="panel">
            <div className="panel-header">
                <h2 className="panel-title">Generated Engineering Graph</h2>
            </div>

            <div className="panel-body">
                <div className="form-group">
                    <label htmlFor="graph-title">Graph Title</label>
                    <input
                        id="graph-title"
                        type="text"
                        className="form-input"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !loading) handleGenerateClick();
                        }}
                        placeholder="Optional (e.g. Reactor Pressure vs. Coolant Flow)"
                    />
                </div>
                    
                <div className="graph-toolbar">
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleGenerateClick}
                        disabled={loading}
                    >
                        <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                            <path d="M21 3v5h-5" />
                        </svg>
                        <span>{loading ? "Generating..." : "Generate Graph"}</span>
                    </button>

                    {plotUrl && (
                        <a
                            href={plotUrl}
                            download={downloadFilename}
                            className="btn btn-success"
                        >
                            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            <span>Download PNG</span>
                        </a>
                    )}

                    {/* Future: Save to Cloud / Export SVG */}
                </div>

                {errorMessage && <div className="inline-error">{errorMessage}</div>}

                {plotUrl ? (
                    <>
                        <p className="graph-subtitle">
                            {selectedYAxis.length > 1
                                ? "Multi-Axis Overlay (Left-Aligned Y-Spines)"
                                : "Single-Axis Plot"}
                        </p>
                        <div className="plot-frame">
                            <img src={plotUrl} alt="Engineering Graph" className="plot-image" />
                        </div>
                    </>
                ) : (
                    <div className="plot-placeholder">
                        <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 3v18h18" />
                            <path d="m7 15 4-4 3 3 5-6" />
                        </svg>
                        <span>
                            {loading
                                ? "Rendering graph via Matplotlib..."
                                : "Select an X-axis and at least one Y-axis, then click Generate Graph."}
                        </span>
                    </div>
                )}
            </div>
        </section>
    );
};

export default GraphGenerator;
