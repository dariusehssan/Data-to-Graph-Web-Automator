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

const LabelList = ({ labels, updateLabel, onDeleteCallback }) => {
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
        <div className="label-list-container">
            <h2>Saved Axis Labels</h2>
            {labels.length === 0 ? (
                <p>No saved axis labels yet. Create one to assign it to any column above.</p>
            ) : (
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
                                <td>{label.Unit || "—"}</td>
                                <td>
                                    <button
                                        className="action-btn btn-update"
                                        onClick={() => updateLabel(label)}
                                    >
                                        Update
                                    </button>
                                    <button
                                        className="action-btn btn-delete"
                                        onClick={() => onDelete(label.Id)}
                                    >
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default LabelList;
