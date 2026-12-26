import React from "react";
import "./Labels.css";

const API_URL = import.meta.env.VITE_API_URL || "https://data-to-graph-backend.onrender.com";

const getDeviceId = () => {
    let deviceId = localStorage.getItem("device_id");
    if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("device_id", deviceId);
    }
    return deviceId;
};

const LabelList = ({ labels, updateLabel, onDeleteCallback, onCreateClick }) => {
    const onDelete = async (id) => {
        try {
            const currentDeviceId = getDeviceId();
            const response = await fetch(
                `${API_URL}/delete_label/${id}?device_id=${encodeURIComponent(currentDeviceId)}`,
                { method: "DELETE" }
            );

            if (response.ok) {
                onDeleteCallback(id);
            } else {
                let errorMessage = "Failed to delete axis label.";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorMessage;
                } catch {
                }
                alert(errorMessage);
            }
        } catch (error) {
            console.error("Error deleting axis label:", error);
            alert("Network error while deleting axis label.");
        }
    };

    return (
        <section className="panel">
            <div className="panel-header">
                <div className="panel-title-group">
                    <h2 className="panel-title">Axis Label Presets</h2>
                    <span className="panel-badge">
                        {labels.length} {labels.length === 1 ? "Preset" : "Presets"}
                    </span>
                </div>
            </div>

            <div className="panel-body">
                {labels.length === 0 ? (
                    <div className="empty-state">
                        No saved axis labels yet. Create one to assign it to any column below.
                    </div>
                ) : (
                    <div className="table-scroll labels-scroll">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Label</th>
                                    <th>Unit</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {labels.map((label) => (
                                    <tr key={label.Id}>
                                        <td>{label.Label}</td>
                                        <td className="mono">{label.Unit || "—"}</td>
                                        <td>
                                            <div className="label-actions">
                                                <button
                                                    type="button"
                                                    className="btn btn-warning btn-sm"
                                                    onClick={() => updateLabel(label)}
                                                >
                                                    Update
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger btn-sm"
                                                    onClick={() => onDelete(label.Id)}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="panel-footer">
                <button type="button" className="btn btn-secondary" onClick={onCreateClick}>
                    + Create New Axis Label
                </button>
            </div>
        </section>
    );
};

export default LabelList;
