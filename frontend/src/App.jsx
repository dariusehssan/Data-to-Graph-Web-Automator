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
    const [uploadedColumns, setUploadedColumns] = useState(null);

    const handleRefresh = (newColumns) => {
        setUploadedColumns(Array.isArray(newCOlumns) ? newColumns : null);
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
        setCurrentLabel({});
        setIsModalOpen(true);
    };

    const openEditModal = (label) => {
        setCurrentLabel(label);
        setIsModalOpen(true);
    };

    const onUpdate = () => {
        closeModal();
        fetchLabels();
    };

    const isEditing = Boolean(currentLabel.Id);

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <svg className="icon brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 3v18h18" />
                        <path d="m7 14 4-4 3 3 6-7" />
                    </svg>
                    <span>Data-to-Graph</span>
                </div>

                <nav className="sidebar-nav" aria-label="Main navigation">
                    <div className="nav-section-label">Workspace</div>
                    <button type="button" className="nav-item active" aria-current="page">
                        <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 3v18h18" />
                            <path d="m7 15 4-4 3 3 5-6" />
                        </svg>
                        <span>Graph Engine</span>
                    </button>

                    {/* Future routes (via react-router-dom): Saved Datasets, Saved Graphs, Account */}
                </nav>

                <div className="sidebar-footer">
                    <div className="session-indicator">
                        <span className="session-dot" aria-hidden="true" />
                        <span>Local device session</span>
                    </div>
                    {/* Future: Signed-in user profile / Sign In action */}
                </div>
            </aside>

            <div className="main-area">
                <header className="topbar">
                    <div className="breadcrumbs">
                        <span>Workspace</span>
                        <span className="breadcrumb-sep">/</span>
                        <span className="breadcrumb-current">Graph Engine</span>
                    </div>
                    <div className="topbar-right">
                        {/* Future: storage quota / account menu */}
                    </div>
                </header>

                <main className="workspace-content">
                    <div className="workspace-grid">
                        <CSVUpload uploadCallback={handleRefresh} />

                        <LabelList
                            labels={labels}
                            updateLabel={openEditModal}
                            onDeleteCallback={handleDeleteLabel}
                            onCreateClick={openCreateModal}
                        />

                        <GraphTable
                            key={refreshKey}
                            labels={labels}
                            initialColumns={uploadedColumns}
                            selectedXAxis={selectedXAxis}
                            setSelectedXAxis={setSelectedXAxis}
                            selectedYAxis={selectedYAxis}
                            setSelectedYAxis={setSelectedYAxis}
                            selectedPresets={selectedPresets}
                            setSelectedPresets={setSelectedPresets}
                        />

                        <GraphGenerator
                            selectedXAxis={selectedXAxis}
                            selectedYAxis={selectedYAxis}
                            selectedPresets={selectedPresets}
                        />
                    </div>
                </main>
            </div>

            {isModalOpen && (
                <div
                    className="modal-backdrop"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeModal();
                    }}
                >
                    <div className="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="label-modal-title">
                        <div className="modal-header">
                            <h3 id="label-modal-title" className="modal-title">
                                {isEditing ? "Edit Axis Label" : "Create Axis Label"}
                            </h3>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={closeModal}
                                aria-label="Close modal"
                            >
                                &times;
                            </button>
                        </div>
                        <LabelForm
                            existingLabel={currentLabel}
                            updateCallback={onUpdate}
                            onCancel={closeModal}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
