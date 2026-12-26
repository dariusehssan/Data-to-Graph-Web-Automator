import { useState, useRef } from "react";
import "./CSVUpload.css";

const API_URL = import.meta.env.VITE_API_URL || "https://data-to-graph-backend.onrender.com";

const getDeviceId = () => {
    let deviceId = localStorage.getItem("device_id");
    if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("device_id", deviceId);
    }
    return deviceId;
};

const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const CSVUpload = ({ uploadCallback }) => {
    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [status, setStatus] = useState(null);
    const fileInputRef = useRef(null);

    const selectFile = (picked) => {
        if (!picked) return;
        setFile(picked);
        setStatus(null);
    };

    const handleFileChange = (e) => {
        selectFile(e.target.files?.[0]);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        selectFile(e.dataTransfer.files?.[0]);
    };

    const handleUpload = async () => {
        if (!file) {
            setStatus({ type: "error", text: "Please select a CSV file first." });
            return;
        }

        setUploading(true);
        setStatus(null);

        try {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("device_id", getDeviceId());

            const response = await fetch(`${API_URL}/upload_data`, {
                method: "POST",
                body: formData,
            });

            let data = {};
            try {
                data = await response.json();
            } catch {
                // Non-JSON response (e.g. HTML 502 during cold start)
            }

            if (!response.ok) {
                setStatus({
                    type: "error",
                    text: data.message || `Upload failed (status ${response.status}).`,
                });
                return;
            }

            setStatus({ type: "success", text: `${file.name} uploaded successfully.` });
            if (fileInputRef.current) fileInputRef.current.value = "";
            setFile(null);
            uploadCallback();
        } catch (err) {
            console.error("Error uploading CSV:", err);
            setStatus({ type: "error", text: "Network error while uploading CSV." });
        } finally {
            setUploading(false);
        }
    };

    return (
        <section className="panel">
            <div className="panel-header">
                <h2 className="panel-title">Data Ingestion &amp; Upload (CSV)</h2>
            </div>

            <div className="panel-body">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="upload-file-input"
                    onChange={handleFileChange}
                />

                <div
                    className={`upload-dropzone ${isDragging ? "is-dragging" : ""}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            fileInputRef.current?.click();
                        }
                    }}
                >
                    <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24" />
                        <path d="M12 12v9" />
                        <path d="m8 16 4-4 4 4" />
                    </svg>
                    <p className="upload-dropzone-text">
                        Drag and drop your CSV file here, or click to browse
                    </p>
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                        }}
                    >
                        Choose CSV File
                    </button>
                </div>

                {file && (
                    <div className="upload-file-bar">
                        <div className="upload-file-meta">
                            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                <path d="M14 2v6h6" />
                            </svg>
                            <span className="upload-file-name mono">{file.name}</span>
                            <span className="upload-file-size mono">{formatFileSize(file.size)}</span>
                        </div>
                        <div className="upload-file-actions">
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                    setFile(null);
                                    if (fileInputRef.current) fileInputRef.current.value = "";
                                }}
                                disabled={uploading}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={handleUpload}
                                disabled={uploading}
                            >
                                {uploading ? "Uploading..." : "Upload to Database"}
                            </button>
                        </div>
                    </div>
                )}

                {status && (
                    <p className={`upload-status ${status.type}`}>{status.text}</p>
                )}
            </div>
        </section>
    );
};

export default CSVUpload;
