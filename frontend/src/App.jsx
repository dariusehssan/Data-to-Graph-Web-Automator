import { useState, useEffect } from "react";
import LabelList from "./LabelList";
import LabelForm from "./LabelForm";
import CSVUpload from "./CSVUpload";
import GraphTable from "./GraphTable";
import GraphGenerator from "./GraphGenerator";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "https://data-to-graph-backend.onrender.com";

const getDeviceId = () => {
    let deviceId = localStorage.getItem("device_id");
    if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("device_id", deviceId);
    }
    return deviceId;
};

function App() {
    const [labels, setLabels] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentLabel, setCurrentLabel] = useState({});
    const [refreshKey, setRefreshKey] = useState(0);
    const [selectedXAxis, setSelectedXAxis] = useState("");
    const [selectedYAxis, setSelectedYAxis] = useState([]);
    const [selectedPresets, setSelectedPresets] = useState({});

    const handleRefresh = () => {
        setRefreshKey((prev) => prev + 1);
        setSelectedXAxis("");
        setSelectedYAxis([]);
        setSelectedPresets({});
    };

    useEffect(() => {
        fetchLabels();
    }, []);

    const fetchLabels = async () => {
        try {
            const currentDeviceId = getDeviceId();
            const response = await fetch(`${API_URL}/labels/${currentDeviceId}`);
            if (!response.ok) {
                throw new Error(`Server returned ${response.status}`);
            }
            const data = await response.json();
            setLabels(data.labels || []);
        } catch (err) {
            console.error("Error fetching labels:", err);
        }
    };

    const handleDeleteLabel = (deletedId) => {
        setSelectedPresets((prev) => {
            const updated = {};
            for (const [col, pid] of Object.entries(prev)) {
                if (Number(pid) !== Number(deletedId)) {
                    updated[col] = pid;
                }
            }
            return updated;
        });
        fetchLabels();
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setCurrentLabel({});
    };

    const openCreateModal = () => {
        if (!isModalOpen) setIsModalOpen(true);
    };

    const openEditModal = (label) => {
        if (isModalOpen) return;
        setCurrentLabel(label);
        setIsModalOpen(true);
    };

    const onUpdate = () => {
        closeModal();
        fetchLabels();
    };

    return (
        <div className="app-container">
            <h1>Graphing Automator</h1>

            <CSVUpload uploadCallback={handleRefresh} />

            <GraphTable
                key={refreshKey}
                labels={labels}
                selectedXAxis={selectedXAxis}
                setSelectedXAxis={setSelectedXAxis}
                selectedYAxis={selectedYAxis}
                setSelectedYAxis={setSelectedYAxis}
                selectedPresets={selectedPresets}
                setSelectedPresets={setSelectedPresets}
            />

            <LabelList
                labels={labels}
                updateLabel={openEditModal}
                onDeleteCallback={handleDeleteLabel}
            />
            <button className="create-preset-btn" onClick={openCreateModal}>
                Create New Axis Label
            </button>

            {isModalOpen && (
                <div className="modal">
                    <div className="modal-content">
                        <span className="close" onClick={closeModal}>&times;</span>
                        <LabelForm
                            existingLabel={currentLabel}
                            updateCallback={onUpdate}
                        />
                    </div>
                </div>
            )}

            <GraphGenerator
                selectedXAxis={selectedXAxis}
                selectedYAxis={selectedYAxis}
                selectedPresets={selectedPresets}
            />
        </div>
    );
}

export default App;
