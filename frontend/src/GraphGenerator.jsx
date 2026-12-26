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

            const response = await axios.post(`${API_URL}/generate_graph`, {
                x_column: selectedXAxis,
                y_columns: selectedYAxis,
                column_presets: columnPresets,
                device_id: currentDeviceId,
            });

            setPlotUrl(response.data.plot);
        } catch (err) {
            console.error("Error generating graph:", err);
            setErrorMessage(err.response?.data?.error || "Failed to generate graph.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="graph-generator-container">
            <button
                className="generate-btn"
                onClick={handleGenerateClick}
                disabled={loading}
            >
                {loading ? "Generating..." : "Generate Graph"}
            </button>

            {errorMessage && <p className="error-message">{errorMessage}</p>}
            {loading && <p className="loading-message">Rendering graph via Matplotlib...</p>}

            {plotUrl && (
                <div className="plot-result-container">
                    <h3>Generated Engineering Graph</h3>
                    <img src={plotUrl} alt="Engineering Graph" className="plot-image" />
                    <div>
                        <a
                            href={plotUrl}
                            download="engineering-graph.png"
                            className="download-btn"
                        >
                            Download PNG
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GraphGenerator;
