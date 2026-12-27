import base64
import io
import os
import uuid
import threading
import pandas as pd
import pyodbc
import csv
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure

_plot_lock = threading.Lock()

def get_db_connection():
    db_user = os.environ.get("DB_USER")
    db_password = os.environ.get("DB_PASSWORD")

    conn_str = (
        "Driver={ODBC Driver 18 for SQL Server};"
        "Server=tcp:dariusehssan1.database.windows.net,1433;"
        "Database=datatograph_db;"
        f"Uid={db_user};"
        f"Pwd={db_password};"
    )
    return pyodbc.connect(conn_str)


class DBConnectionManager:
    def __enter__(self):
        self.conn = get_db_connection()
        return self.conn.cursor()

    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type is None:
            self.conn.commit()
        else:
            self.conn.rollback()

        self.conn.close()


class AxisLabel:
    def __init__(self, label, unit, device_id, id=None):
        self.label = label
        self.unit = unit
        self.device_id = device_id
        self.id = id

    def create(self):
        with DBConnectionManager() as cursor:
            cursor.execute(
                """
                EXEC [dbo].[CreateAxisLabel]
                @Label = ?, @Unit = ?, @DeviceID = ?
                """,
                (self.label, self.unit, self.device_id),
            )

    def update(self):
        with DBConnectionManager() as cursor:
            cursor.execute(
                """
                EXEC [dbo].[UpdateAxisLabel]
                @Id = ?, @Label = ?, @Unit = ?, @DeviceID = ?
                """,
                (self.id, self.label, self.unit, self.device_id),
            )

    @classmethod
    def delete_by_id(cls, label_id, device_id):
        with DBConnectionManager() as cursor:
            cursor.execute(
                "EXEC [dbo].[DeleteAxisLabel] @Id = ?, @DeviceID = ?",
                (label_id, device_id),
            )

    @classmethod
    def get_by_device(cls, device_id):
        with DBConnectionManager() as cursor:
            cursor.execute("EXEC [dbo].[GetAxisLabels] @DeviceID = ?", (device_id,))
            columns = [column[0] for column in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]

    @classmethod
    def get_by_ids(cls, device_id, label_ids):
        clean_ids = list({
            int(lid) for lid in label_ids
            if lid is not None and str(lid).strip() != ""
        })
        if not clean_ids:
            return {}

        placeholders = ", ".join("?" for _ in clean_ids)
        with DBConnectionManager() as cursor:
            cursor.execute(
                f"""
                SELECT Id, Label, Unit
                FROM [dbo].[AxisLabels]
                WHERE DeviceID = ? AND Id IN ({placeholders})
                """,
                (device_id, *clean_ids),
            )
            return {
                row[0]: cls(label=row[1], unit=row[2], device_id=device_id, id=row[0])
                for row in cursor.fetchall()
            }


class DataUploader:
    def __init__(self, file, device_id):
        self.file = file
        self.device_id = device_id
        self.upload_id = uuid.uuid4()
        sep = self._detect_separator(self.file)
        self.df = pd.read_csv(self.file, sep=sep, engine="c")

    def clean_data(self):
        self.df.columns = (
            self.df.columns.str.strip()
            .str.replace(" ", "_")
            .str.replace(r"[()]", "", regex=True)
        )

    def save(self):
        upload_id = str(self.upload_id)
        cols = [str(c) for c in self.df.columns]
        rows = []

        for row_idx, row in enumerate(self.df.itertuples(index=False, name=None)):
            for col, val in zip(cols, row):
                rows.append((upload_id, row_idx, col, str(val), self.device_id))

        with DBConnectionManager() as cursor:
            cursor.execute("EXEC [dbo].[ClearDeviceRawData] @DeviceID = ?", (self.device_id,))
            if rows:
                cursor.fast_executemany = True
                cursor.executemany(
                    "INSERT INTO [dbo].[RawGraphData] (UploadID, RowIndex, ColumnName, Value, DeviceID) VALUES (?, ?, ?, ?, ?)",
                    rows,
                )

    @classmethod
    def get_csv_table(cls, device_id):
        with DBConnectionManager() as cursor:
            cursor.execute(
                "SELECT DISTINCT ColumnName FROM RawGraphData WHERE DeviceID = ?",
                (device_id,),
            )
            return [row[0] for row in cursor.fetchall()]

    @staticmethod
    def _detect_separator(file_obj):
        sample_bytes = file_obj.read(8192)
        file_obj.seek(0)
        sample = sample_bytes.decode("utf-8-sig", errors="ignore")
        if len(sample_bytes) == 8192 and "\n" in sample:
            sample = sample.rsplit("\n", 1)[0]
        try:
            return csv.Sniffer().sniff(sample, delimiters=",;").delimiter
        except csv.Error:
            return ","


class GraphBuilder:
    def __init__(self, device_id, x_column, y_columns, column_labels=None, title=None):
        self.device_id = device_id
        self.x_column = x_column
        self.y_columns = [y_columns] if isinstance(y_columns, str) else y_columns
        self.column_labels = column_labels or {}
        self.title = (title or "").strip()

    def fetch_data(self):
        selected_cols = list(dict.fromkeys([self.x_column, *self.y_columns]))
        placeholders = ", ".join("?" for _ in selected_cols)

        with DBConnectionManager() as cursor:
            cursor.execute(
                f"""
                SELECT RowIndex, ColumnName, Value
                FROM RawGraphData
                WHERE DeviceID = ? AND ColumnName IN ({placeholders})
                ORDER BY RowIndex
                """,
                (self.device_id, *selected_cols),
            )
            rows = cursor.fetchall()

        if not rows:
            raise ValueError("No data found in database for the selected columns.")

        df_raw = pd.DataFrame(
            [tuple(r) for r in rows],
            columns=["RowIndex", "ColumnName", "Value"],
        )
        self.df = df_raw.pivot(index="RowIndex", columns="ColumnName", values="Value")

    def _get_axis_text(self, col_name):
        preset = self.column_labels.get(col_name)
        if not preset:
            return col_name, col_name

        label = (preset.label or "").strip() or col_name
        unit = (preset.unit or "").strip()
        axis_text = f"{label} / {unit}" if unit else label
        return axis_text, label

    def build_image(self):
        missing_cols = [col for col in self.y_columns + [self.x_column] if col not in self.df.columns]
        if missing_cols:
            raise ValueError(f"Missing columns in data: {missing_cols}")

        x_raw = self.df[self.x_column]
        x_num = pd.to_numeric(x_raw, errors="coerce")
        x_is_numeric = x_num.notna().any()
        x_vals = x_num if x_is_numeric else x_raw

        y_series = []
        for y_col in self.y_columns:
            y_vals = pd.to_numeric(self.df[y_col], errors="coerce")
            if y_vals.isna().all():
                raise ValueError(
                    f"Column '{y_col}' has no numeric values and cannot be plotted on the Y-axis."
                )
            y_series.append((y_col, y_vals))

        if x_is_numeric:
            order = x_vals.sort_values(kind="mergesort").index
            x_vals = x_vals.loc[order]
            y_series = [(col, s.loc[order]) for col, s in y_series]

        n_plots = len(y_series)
        fig = Figure(figsize=(8, 5))
        canvas = FigureCanvasAgg(fig)
        host = fig.subplots()
        host.grid(True, linestyle="--", alpha=0.6)

        show_markers = len(x_vals) <= 100
        axes = []
        lines = []
        for i, (y_col, y_vals) in enumerate(y_series):
            color = f"C{i % 10}"
            if i == 0:
                ax = host
            else:
                ax = host.twinx()
                ax.spines["right"].set_visible(False)
                ax.spines["left"].set_visible(True)
                ax.yaxis.set_label_position("left")
                ax.yaxis.tick_left()

            axis_text, legend_text = self._get_axis_text(y_col)

            (line,) = ax.plot(
                x_vals,
                y_vals,
                label=legend_text,
                color=color,
                marker="o" if show_markers else None,
                markersize=3 if show_markers else 0,
                linewidth=1.5 if show_markers else 1.2,
            )
            lines.append(line)

            if n_plots > 1:
                ax.set_ylabel(axis_text, color=color, labelpad=2)
                ax.tick_params(axis="y", colors=color, pad=2, labelsize=9)
                ax.spines["left"].set_color(color)
            else:
                ax.set_ylabel(axis_text, labelpad=2)

            axes.append(ax)

        img_io = io.BytesIO()
        with _plot_lock:
            if n_plots > 1:
                canvas.draw()
                renderer = canvas.get_renderer()
                pts_per_px = 72.0 / fig.dpi
                offset_pts = 0.0
                for i in range(1, n_plots):
                    prev_ax = axes[i - 1]
                    spine_x = prev_ax.spines["left"].get_window_extent(renderer).x0
                    yaxis_bbox = prev_ax.yaxis.get_tightbbox(renderer)
                    width_pts = (
                        (spine_x - yaxis_bbox.x0) * pts_per_px
                        if yaxis_bbox is not None
                        else 38.0
                    )
                    offset_pts += width_pts + 12.0
                    axes[i].spines["left"].set_position(("outward", offset_pts))

            xlabel_text, _ = self._get_axis_text(self.x_column)
            host.set_xlabel(xlabel_text)

            if n_plots == 1:
                host.legend()
            else:
                host.legend(
                    lines,
                    [line.get_label() for line in lines],
                    loc="lower center",
                    bbox_to_anchor=(0.5, 1.02),
                    ncol=min(n_plots, 3),
                    frameon=False,
                )

            if self.title:
                if n_plots == 1:
                    title_pad = 12
                else:
                    n_legend_rows = (n_plots + 2) // 3
                    title_pad = 14 + 22 * n_legend_rows
                host.set_title(self.title, fontsize=13, fontweight="bold", pad=title_pad)

            fig.savefig(img_io, format="png", dpi=150, bbox_inches="tight")

        img_io.seek(0)
        return base64.b64encode(img_io.getvalue()).decode("utf8")
