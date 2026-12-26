import uuid
import pandas as pd
from matplotlib.figure import Figure
import io
import base64
import pyodbc
import os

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


class DBConnectionManager():
    def __enter__(self):
        self.conn = get_db_connection()
        cursor = self.conn.cursor()
        return cursor

    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type is None:
            self.conn.commit()

        self.conn.close()

class GraphPreset():
    def __init__(self, xlabel, xunit, ylabel, yunit, device_id, id=None):
        self.xlabel = xlabel
        self.xunit = xunit
        self.ylabel = ylabel
        self.yunit = yunit
        self.device_id = device_id
        self.id = id

    def create(self):
        with DBConnectionManager() as cursor:
            cursor.execute("""
                EXEC [dbo].[CreateGraphPreset] 
                @xlabel = ?, @xunit = ?, @ylabel = ?, @yunit = ?, @DeviceID = ?""", 
                (self.xlabel, self.xunit, self.ylabel, self.yunit, self.device_id)
            )

    def update_label(self):
        with DBConnectionManager() as cursor:
            cursor.execute("""
                EXEC [dbo].[UpdateGraphPreset] 
                @id = ?, @xlabel = ?, @xunit = ?, @ylabel = ?, @yunit = ?""",
                (self.id, self.xlabel, self.xunit, self.ylabel, self.yunit)
            )

    def delete(self):
        with DBConnectionManager() as cursor:
            cursor.execute("EXEC [dbo].[DeleteGraphPreset] @id = ?", (self.id,))

    @classmethod
    def get_by_device(cls, device_id):
        with DBConnectionManager() as cursor:
            cursor.execute("EXEC [dbo].[GetGraphPresets] @DeviceID = ?", (device_id,))
            columns = [column[0] for column in cursor.description]
            labels = [dict(zip(columns, row)) for row in cursor.fetchall()]
            return labels

    @classmethod
    def get_csv_table(cls, device_id):
        with DBConnectionManager() as cursor:
            cursor.execute("SELECT DISTINCT ColumnName FROM RawGraphData WHERE DeviceID = ?", (device_id,))
            columns = [row[0] for row in cursor.fetchall()]
            return columns

    @classmethod
    def get_by_id(cls, preset_id):
        with DBConnectionManager() as cursor:
            cursor.execute("""
                SELECT xlabel, xunit, ylabel, yunit, DeviceID 
                FROM GraphPresets 
                WHERE id = ?
            """, (preset_id,))
            row = cursor.fetchone()

            if row:
                return cls(
                    xlabel = row[0], 
                    xunit = row[1], 
                    ylabel = row[2], 
                    yunit = row[3], 
                    device_id = row[4],
                    id = preset_id
                )
            return None

class DataUploader:
    def __init__(self, file, device_id):
        self.file = file
        self.device_id = device_id
        self.upload_id = uuid.uuid4()
        self.df = pd.read_csv(self.file, sep=r'[,;]', engine='python')
        
    def clean_data(self):
        self.df.columns = self.df.columns.str.strip().str.replace(' ', '_').str.replace(r'[()]', '', regex=True)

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

class GraphBuilder():
    def __init__(self, device_id, x_column, y_columns, preset):
        self.device_id = device_id
        self.x_column = x_column
        self.y_columns = [y_columns] if isinstance(y_columns, str) else y_columns
        self.preset = preset

    def fetch_data(self):
        conn = get_db_connection()
        try:
            df_raw = pd.read_sql("SELECT RowIndex, ColumnName, Value FROM RawGraphData WHERE DeviceID = ? ORDER BY RowIndex", conn, params=[self.device_id])
        finally:
            conn.close()
        if df_raw.empty:
            raise ValueError("No data found in database.")

        self.df = df_raw.pivot(index="RowIndex", columns="ColumnName", values="Value")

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

        def format_label(label, unit, fallback):
            label = (label or "").strip() or fallback
            unit = (unit or "").strip()
            return f"{label} / {unit}" if unit else label

        n_plots = len(y_series)
        fig = Figure(figsize=(8, 5))
        host = fig.subplots()
        host.grid(True, linestyle="--", alpha=0.6)

        lines = []
        for i, (y_col, y_vals) in enumerate(y_series):
            color = f"C{i % 10}"
            if i == 0:
                ax = host
            else:
                ax = host.twinx()
                ax.spines["right"].set_visible(False)
                ax.spines["left"].set_visible(True)
                ax.spines["left"].set_position(("outward", 70 * i))
                ax.yaxis.set_label_position("left")
                ax.yaxis.tick_left()

            (line,) = ax.plot(
                x_vals,
                y_vals,
                label=y_col,
                color=color,
                marker="o",
                markersize=3,
                linewidth=1.5,
            )
            lines.append(line)

            if n_plots == 1 and self.preset:
                ax.set_ylabel(format_label(self.preset.ylabel, self.preset.yunit, y_col))
            else:
                ax.set_ylabel(y_col, color=color if n_plots > 1 else None)

            if n_plots > 1:
                ax.tick_params(axis="y", colors=color)
                ax.spines["left"].set_color(color)

        if self.preset:
            xlabel_text = format_label(self.preset.xlabel, self.preset.xunit, self.x_column)
        else:
            xlabel_text = self.x_column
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

        img_io = io.BytesIO()
        fig.savefig(img_io, format="png", dpi=150, bbox_inches="tight")
        img_io.seek(0)
        plot_url = base64.b64encode(img_io.getvalue()).decode("utf8")

        return plot_url
