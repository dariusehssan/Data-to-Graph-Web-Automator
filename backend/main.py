import os

from flask import Flask, jsonify, request
from flask_cors import CORS

from Classes import AxisLabel, DBConnectionManager, DataUploader, GraphBuilder

app = Flask(__name__)
CORS(app)


@app.route("/", methods=["GET"])
def home():
    return {"status": "Backend is running successfully!"}


@app.route("/labels/<device_id>", methods=["GET"])
def get_labels(device_id):
    labels = AxisLabel.get_by_device(device_id)
    return jsonify({"labels": labels}), 200


@app.route("/create_labels", methods=["POST"])
def create_labels():
    data = request.get_json() or {}
    label = (data.get("label") or "").strip()
    unit = (data.get("unit") or "").strip() or None
    device_id = data.get("device_id")

    if not device_id or not label:
        return jsonify({"message": "Device ID and label are required."}), 400

    AxisLabel(label=label, unit=unit, device_id=device_id).create()
    return jsonify({"message": "Label created!"}), 201


@app.route("/update_label/<int:id>", methods=["PUT"])
def update_label(id):
    data = request.get_json() or {}
    label = (data.get("label") or "").strip()
    unit = (data.get("unit") or "").strip() or None
    device_id = data.get("device_id")

    if not device_id or not label:
        return jsonify({"message": "Device ID and label are required."}), 400

    AxisLabel(label=label, unit=unit, device_id=device_id, id=id).update()
    return jsonify({"message": "Label preset updated!"}), 200


@app.route("/delete_label/<int:id>", methods=["DELETE"])
def delete_label(id):
    device_id = request.args.get("device_id")
    if not device_id:
        return jsonify({"message": "Device ID missing"}), 400

    AxisLabel.delete_by_id(id, device_id)
    return jsonify({"message": "Label preset deleted!"}), 200


@app.route("/upload_data", methods=["POST"])
def upload_data():
    if "file" not in request.files:
        return jsonify({"message": "No file uploaded"}), 400

    device_id = request.form.get("device_id")
    if not device_id:
        return jsonify({"message": "Device ID missing"}), 400

    try:
        uploader = DataUploader(request.files["file"], device_id)
        uploader.clean_data()
        uploader.save()

        columns = list(dict.fromkeys(str(c) for c in uploader.df.columns))

        return jsonify({
            "message": "CSV data successfully saved!",
            "upload_id": str(uploader.upload_id),
            "columns": columns,
        }), 201

    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500


@app.route("/csv_table", methods=["GET"])
def csv_table():
    device_id = request.args.get("device_id")
    if not device_id:
        return jsonify({"error": "Device ID missing"}), 400

    columns = DataUploader.get_csv_table(device_id)
    return jsonify({"columns": columns}), 200


@app.route("/rename_column", methods=["PUT"])
def rename_column():
    data = request.get_json() or {}
    device_id = data.get("device_id")
    old_name = data.get("old_name")
    new_name = (data.get("new_name") or "").strip()

    if not device_id or not old_name or not new_name:
        return jsonify({"error": "Device ID, old_name, and new_name are required."}), 400

    if new_name == old_name:
        return jsonify({"message": "Column name unchanged.", "saved_name": new_name}), 200

    try:
        with DBConnectionManager() as cursor:
            cursor.execute(
                """
                SELECT TOP 1 1
                FROM RawGraphData
                WHERE DeviceID = ? AND ColumnName = ? AND ColumnName <> ?
                """,
                (device_id, new_name, old_name),
            )
            if cursor.fetchone():
                return jsonify({"error": f"A column named '{new_name}' already exists."}), 409

            cursor.execute(
                """
                UPDATE RawGraphData
                SET ColumnName = ?
                WHERE ColumnName = ? AND DeviceID = ?
                """,
                (new_name, old_name, device_id),
            )

        return jsonify({
            "message": "Column successfully renamed!",
            "saved_name": new_name,
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/generate_graph", methods=["POST"])
def generate_graph():
    data = request.get_json() or {}
    device_id = data.get("device_id")
    x_column = data.get("x_column")
    y_columns = data.get("y_columns")
    column_presets = data.get("column_presets") or {}
    title = (data.get("title") or "").strip()

    if not device_id or not x_column or not y_columns:
        return jsonify({"error": "Device ID, X, and Y axes columns are required."}), 400

    if isinstance(y_columns, str):
        y_columns = [y_columns]

    if not isinstance(column_presets, dict):
        return jsonify({"error": "column_presets must be an object mapping columns to label IDs."}), 400

    try:
        selected_cols = {x_column, *y_columns}
        requested_ids = [
            pid for col, pid in column_presets.items()
            if col in selected_cols and pid is not None and str(pid).strip() != ""
        ]
        preset_map = AxisLabel.get_by_ids(device_id, requested_ids)

        column_labels = {}
        for col in selected_cols:
            pid = column_presets.get(col)
            if pid is not None and str(pid).strip() != "":
                preset = preset_map.get(int(pid))
                if preset:
                    column_labels[col] = preset

        builder = GraphBuilder(device_id, x_column, y_columns, column_labels, title=title)
        builder.fetch_data()
        plot_url = builder.build_image()

        return jsonify({"plot": f"data:image/png;base64,{plot_url}"}), 200

    except (ValueError, TypeError) as e:
        return jsonify({"error": str(e)}), 400


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
