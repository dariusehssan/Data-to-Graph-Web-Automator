import { useState, useEffect } from "react";
import axios from "axios";
import "./GraphTable.css";

const API_URL = import.meta.env.VITE_API_URL || "https://data-to-graph-backend.onrender.com";

const getDeviceId = () => {
    let deviceId = localStorage.getItem("device_id");
    if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("device_id", deviceId);
    }
    return deviceId;
};

const GraphTable = ({labels, initialColumns = null, selectedXAxis, setSelectedXAxis, selectedYAxis, setSelectedYAxis, selectedPresets, setSelectedPresets}) => {
    const [columns, setColumns] = useState(initialColumns ?? []);
    const [loading, setLoading] = useState(initialColumns === null);
    const [editingCol, setEditingCol] = useState(null);
    const [tempName, setTempName] = useState("");

    useEffect(() => {
        if (initialColumns !== null) return;
        
        const currentDeviceId = getDeviceId();
        axios
            .get(`${API_URL}/csv_table`, {
                params: { device_id: currentDeviceId },
            })
            .then((res) => {
                setColumns(res.data.columns || []);
                setLoading(false);
            })
            .catch((err) => {
                console.error("Error fetching columns:", err);
                setLoading(false);
            });
    }, [initialColumns]);

    const handleStartEdit = (colName) => {
        setEditingCol(colName);
        setTempName(colName);
    };

    const handleSaveRename = async (oldName) => {
        const newNameTrimmed = tempName.trim();
        if (!newNameTrimmed || newNameTrimmed === oldName) {
            setEditingCol(null);
            return;
        }

        try {
            const currentDeviceId = getDeviceId();
            await axios.put(`${API_URL}/rename_column`, {
                old_name: oldName,
                new_name: newNameTrimmed,
                device_id: currentDeviceId,
            });

            setColumns((prev) => prev.map((c) => (c === oldName ? newNameTrimmed : c)));

            if (selectedXAxis === oldName) setSelectedXAxis(newNameTrimmed);
            setSelectedYAxis((prev) => prev.map((y) => (y === oldName ? newNameTrimmed : y)));

            setSelectedPresets((prev) => {
                if (!(oldName in prev)) return prev;
                const updated = { ...prev };
                updated[newNameTrimmed] = updated[oldName];
                delete updated[oldName];
                return updated;
            });

            setEditingCol(null);
        } catch (err) {
            console.error("Error renaming column:", err);
            alert(err.response?.data?.error || "Failed to rename column.");
            setEditingCol(null);
        }
    };

    const handleYAxisChange = (colName) => {
        setSelectedYAxis((prevSelected) =>
            prevSelected.includes(colName)
                ? prevSelected.filter((item) => item !== colName)
                : [...prevSelected, colName]
        );
    };

    const handlePresetChange = (colName, value) => {
        setSelectedPresets((prev) => {
            const updated = { ...prev };
            if (value === "") {
                delete updated[colName];
            } else {
                updated[colName] = Number(value);
            }
            return updated;
        });
    };

    return (
        <section className="panel">
            <div className="panel-header">
                <div className="panel-title-group">
                    <h2 className="panel-title">Dataset Structure &amp; Axis Configuration</h2>
                    {!loading && (
                        <span className="panel-badge">
                            {columns.length} {columns.length === 1 ? "column" : "columns"} detected
                        </span>
                    )}
                </div>
            </div>

            <div className="panel-body">
                <div className="hint-bar">
                    <svg className="icon-sm hint-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 16v-4" />
                        <path d="M12 8h.01" />
                    </svg>
                    <span>Click any column name to rename it inline. Select one X-Axis and one or more Y-Axes.</span>
                </div>

                {loading ? (
                    <div className="empty-state">Loading columns...</div>
                ) : columns.length === 0 ? (
                    <div className="empty-state">
                        No dataset uploaded yet. Upload a CSV file above to configure axes.
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th className="col-index">#</th>
                                    <th className="col-name-cell">Column Name</th>
                                    <th className="center-align col-axis-cell">
                                        X-Axis
                                        <span className="th-sub">Select one</span>
                                    </th>
                                    <th className="center-align col-axis-cell">
                                        Y-Axis
                                        <span className="th-sub">Multiple</span>
                                    </th>
                                    <th className="col-preset-cell">Axis Label Preset</th>
                                </tr>
                            </thead>
                            <tbody>
                                {columns.map((colName, index) => (
                                    <tr key={colName}>
                                        <td className="col-index mono">{index + 1}</td>
                                        <td>
                                            {editingCol === colName ? (
                                                <div className="edit-row">
                                                    <input
                                                        type="text"
                                                        className="rename-input"
                                                        value={tempName}
                                                        onChange={(e) => setTempName(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") handleSaveRename(colName);
                                                            if (e.key === "Escape") setEditingCol(null);
                                                        }}
                                                        autoFocus
                                                    />
                                                    <button
                                                        type="button"
                                                        className="btn btn-primary btn-sm"
                                                        onClick={() => handleSaveRename(colName)}
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-secondary btn-sm"
                                                        onClick={() => setEditingCol(null)}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <span
                                                    className="editable-col mono"
                                                    onClick={() => handleStartEdit(colName)}
                                                    title="Click to rename"
                                                >
                                                    <span>{colName}</span>
                                                    <svg className="icon-sm edit-pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M12 20h9" />
                                                        <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                                                    </svg>
                                                </span>
                                            )}
                                        </td>
                                        <td className="center-align">
                                            <input
                                                type="radio"
                                                name="xaxis"
                                                className="axis-control"
                                                value={colName}
                                                checked={selectedXAxis === colName}
                                                onChange={() => setSelectedXAxis(colName)}
                                            />
                                        </td>
                                        <td className="center-align">
                                            <input
                                                type="checkbox"
                                                className="axis-control"
                                                value={colName}
                                                checked={selectedYAxis.includes(colName)}
                                                onChange={() => handleYAxisChange(colName)}
                                            />
                                        </td>
                                        <td>
                                            <select
                                                className="preset-select"
                                                value={selectedPresets[colName] ?? ""}
                                                onChange={(e) => handlePresetChange(colName, e.target.value)}
                                            >
                                                <option value="">Default (column name)</option>
                                                {labels.map((label) => (
                                                    <option key={label.Id} value={label.Id}>
                                                        {label.Unit ? `${label.Label} / ${label.Unit}` : label.Label}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="panel-footer selection-summary">
                <div className="summary-row">
                    <span className="summary-label">Selected X-Axis:</span>
                    <span className="summary-value mono">{selectedXAxis || "None"}</span>
                </div>
                <div className="summary-row">
                    <span className="summary-label">Selected Y-Axes ({selectedYAxis.length}):</span>
                    <span className="summary-value mono">
                        {selectedYAxis.length > 0 ? selectedYAxis.join(", ") : "None"}
                    </span>
                </div>
            </div>
        </section>
    );
};

export default GraphTable;
