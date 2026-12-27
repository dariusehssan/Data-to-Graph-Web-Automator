/****** Object:  Table [dbo].[AxisLabels]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[AxisLabels](
	[Id] [int] IDENTITY(1,1) NOT NULL,
	[Label] [nvarchar](100) NOT NULL,
	[Unit] [nvarchar](50) NULL,
	[DeviceID] [varchar](255) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[Id] ASC
)WITH (STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[RawGraphData]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[RawGraphData](
	[UploadID] [varchar](36) NULL,
	[RowIndex] [int] NULL,
	[ColumnName] [varchar](255) NULL,
	[Value] [varchar](255) NULL,
	[CreatedAt] [datetime] NULL,
	[DeviceID] [varchar](255) NULL
) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Object:  Index [IX_AxisLabels_DeviceID]    Script Date: 26/12/2026 12:17:27 ******/
CREATE NONCLUSTERED INDEX [IX_AxisLabels_DeviceID] ON [dbo].[AxisLabels]
(
	[DeviceID] ASC
)WITH (STATISTICS_NORECOMPUTE = OFF, DROP_EXISTING = OFF, ONLINE = OFF, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
ALTER TABLE [dbo].[RawGraphData] ADD  DEFAULT (getdate()) FOR [CreatedAt]
GO
/****** Object:  StoredProcedure [dbo].[ClearDeviceRawData]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
-- Author:		dariusehssan
-- Create date: 16/08/2026
-- Description:	
-- =============================================
CREATE PROCEDURE [dbo].[ClearDeviceRawData]
    -- Add the parameters for the stored procedure here
    @DeviceID varchar(255)
AS
BEGIN
    -- SET NOCOUNT ON added to prevent extra result sets from
    -- interfering with SELECT statements.
    SET NOCOUNT ON;

    -- Insert statements for procedure here
    DELETE FROM [dbo].[RawGraphData] 
    WHERE DeviceID = @DeviceID;
END
GO
/****** Object:  StoredProcedure [dbo].[CreateAxisLabel]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
-- Author:		dariusehssan
-- Create date: 12/26/2026
-- Description:
-- =============================================
CREATE PROCEDURE [dbo].[CreateAxisLabel]
    -- Add the parameters for the stored procedure here
    @Label nvarchar(100),
    @Unit nvarchar(50) = NULL,
    @DeviceID varchar(255)
AS
BEGIN
    -- SET NOCOUNT ON added to prevent extra result sets from
    -- interfering with SELECT statements.
    SET NOCOUNT ON;

    -- Insert statements for procedure here
    INSERT INTO [dbo].[AxisLabels] (Label, Unit, DeviceID)
    VALUES (@Label, @Unit, @DeviceID);
END
GO
/****** Object:  StoredProcedure [dbo].[DeleteAxisLabel]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
-- Author:		dariusehssan
-- Create date: 12/26/2026
-- Description:
-- =============================================
CREATE PROCEDURE [dbo].[DeleteAxisLabel]
    -- Add the parameters for the stored procedure here
    @Id int,
    @DeviceID varchar(255)
AS
BEGIN
    -- SET NOCOUNT ON added to prevent extra result sets from
    -- interfering with SELECT statements.
    SET NOCOUNT ON;

    -- Insert statements for procedure here
    DELETE FROM [dbo].[AxisLabels]
    WHERE Id = @Id AND DeviceID = @DeviceID;
END
GO
/****** Object:  StoredProcedure [dbo].[GetAxisLabels]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
-- Author:		dariusehssan
-- Create date: 12/26/2026
-- Description:
-- =============================================
CREATE PROCEDURE [dbo].[GetAxisLabels]
    -- Add the parameters for the stored procedure here
    @DeviceID varchar(255)
AS
BEGIN
    -- SET NOCOUNT ON added to prevent extra result sets from
    -- interfering with SELECT statements.
    SET NOCOUNT ON;

    -- Insert statements for procedure here
    SELECT Id, Label, Unit
    FROM [dbo].[AxisLabels]
    WHERE DeviceID = @DeviceID
    ORDER BY Id;
END
GO
/****** Object:  StoredProcedure [dbo].[UpdateAxisLabel]    Script Date: 26/12/2026 12:17:27 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
-- Author:		dariusehssan
-- Create date: 12/26/2026
-- Description:
-- =============================================
CREATE PROCEDURE [dbo].[UpdateAxisLabel]
    -- Add the parameters for the stored procedure here
    @Id int,
    @Label nvarchar(100),
    @Unit nvarchar(50) = NULL,
    @DeviceID varchar(255)
AS
BEGIN
    -- SET NOCOUNT ON added to prevent extra result sets from
    -- interfering with SELECT statements.
    SET NOCOUNT ON;

    -- Insert statements for procedure here
    UPDATE [dbo].[AxisLabels]
    SET Label = @Label,
        Unit = @Unit
    WHERE Id = @Id AND DeviceID = @DeviceID;
END
GO
/****** Object:  Index [IX_RawGraphData_Device_Col_Row]    Script Date: 27/12/2026 15:45:01 ******/
CREATE NONCLUSTERED INDEX [IX_RawGraphData_Device_Col_Row]
ON [dbo].[RawGraphData] ([DeviceID] ASC, [ColumnName] ASC, [RowIndex] ASC)
INCLUDE ([Value]);
ALTER DATABASE [datatograph_db] SET  READ_WRITE 
GO
