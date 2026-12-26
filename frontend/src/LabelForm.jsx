import { useState } from "react";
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

const LabelForm = ({ existingLabel = {}, updateCallback, onCancel }) => {
    const [label, setLabel] = useState(existingLabel.Label || "");
    const [unit, setUnit] = useState(existingLabel.Unit || "");
    const [saving, setSaving] = useState(false);

    const updating = Boolean(existingLabel.Id);

    const onSubmit = async (e) => {
        e.preventDefault();

        const trimmedLabel = label.trim();
        if (!trimmedLabel) {
            alert("Label is required.");
            return;
        }

        setSaving(true);
        try {
            const currentDeviceId = getDeviceId();
            const data = {
                label: trimmedLabel,
                unit: unit.trim(),
                device_id: currentDeviceId,
            };
            const url = `${API_URL}/${updating ? `update_label/${existingLabel.Id}` : "create_labels"}`;

            const response = await fetch(url, {
                method: updating ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                let errorMessage = "Failed to save axis label.";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorMessage;
                } catch {
                }
                alert(errorMessage);
                return;
            }

            updateCallback();
        } catch (err) {
            console.error("Error saving label:", err);
            alert("Network error while saving axis label.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="label-form" onSubmit={onSubmit}>
            <div className="form-group">
                <label htmlFor="label">Axis Label</label>
                <input
                    type="text"
                    id="label"
                    className="form-input"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Inlet Pressure"
                    autoFocus
                    required
                />
            </div>
            <div className="form-group">
                <label htmlFor="unit">Unit</label>
                <input
                    type="text"
                    id="unit"
                    className="form-input"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="Optional (e.g. kPa, °C)"
                />
            </div>
            <div className="form-actions">
                <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={onCancel}
                    disabled={saving}
                >
                    Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Saving..." : updating ? "Update" : "Create"}
                </button>
            </div>
        </form>
    );
};

export default LabelForm;
