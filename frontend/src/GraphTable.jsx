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

const GraphTable = ({labels, selectedXAxis, setSelectedXAxis, selectedYAxis, setSelectedYAxis, selectedPresets, setSelectedPresets, }) => {
    const [columns, setColumns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingCol, setEditingCol] = useState(null);
    const [tempName, setTempName] = useState("");

    useEffect(() => {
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
    }, []);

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
        setSelectedYAxis((prevSelected) => {
            if (prevSelected.includes(colName)) {
                return prevSelected.filter((item) => item !== colName);
            }
            return [...prevSelected, colName];
        });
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

    if (loading) return <div>Loading columns...</div>;

    return (
        <div className="graph-table-container">
            <h3>Raw Data Table Structure</h3>
            <p className="rename-hint">
                💡 <em>Click any database column name below to rename it inline.</em>
            </p>
            <table className="data-table">
                <thead>
                    <tr>
                        <th>Column Index</th>
                        <th>Database Column Name</th>
                        <th>X-Axis (Select One)</th>
                        <th>Y-Axis (Select Multiple)</th>
                        <th>Axis Label Preset</th>
                    </tr>
                </thead>
                <tbody>
                    {columns.map((colName, index) => (
                        <tr key={colName}>
                            <td>{index + 1}</td>
                            <td>
                                {editingCol === colName ? (
                                    <div className="edit-container">
                                        <input
                                            type="text"
                                            className="rename-input"
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            autoFocus
                                        />
                                        <button
                                            className="rename-btn save-btn"
                                            onClick={() => handleSaveRename(colName)}
                                        >
                                            Save
                                        </button>
                                        <button
                                            className="rename-btn cancel-btn"
                                            onClick={() => setEditingCol(null)}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                ) : (
                                    <span
                                        className="editable-column-name"
                                        onClick={() => handleStartEdit(colName)}
                                        title="Click to rename"
                                    >
                                        {colName} ✏️
                                    </span>
                                )}
                            </td>
                            <td className="center-align">
                                <input
                                    type="radio"
                                    name="xaxis"
                                    value={colName}
                                    checked={selectedXAxis === colName}
                                    onChange={() => setSelectedXAxis(colName)}
                                />
                            </td>
                            <td className="center-align">
                                <input
                                    type="checkbox"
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
            <div className="selection-summary">
                <p><strong>Selected X-Axis:</strong> {selectedXAxis || "None"}</p>
                <p><strong>Selected Y-Axis:</strong> {selectedYAxis.join(", ") || "None"}</p>
            </div>
        </div>
    );
};

export default GraphTable;
