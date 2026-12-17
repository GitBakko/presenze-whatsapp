BEGIN TRY

BEGIN TRAN;

CREATE TABLE [dbo].[AttendanceCorrectionRequest] (
    [tenantId] NVARCHAR(1000) NOT NULL,
    [id] NVARCHAR(1000) NOT NULL,
    [employeeId] NVARCHAR(1000) NOT NULL,
    [requestedById] NVARCHAR(1000) NOT NULL,
    [date] NVARCHAR(1000) NOT NULL,
    [reason] NVARCHAR(MAX) NOT NULL,
    [originalRecords] NVARCHAR(MAX) NOT NULL,
    [proposedRecords] NVARCHAR(MAX) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [AttendanceCorrectionRequest_status_df] DEFAULT 'PENDING',
    [reviewNotes] NVARCHAR(MAX) NULL,
    [reviewedById] NVARCHAR(1000) NULL,
    [reviewedAt] DATETIME2 NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [AttendanceCorrectionRequest_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [version] INT NOT NULL CONSTRAINT [AttendanceCorrectionRequest_version_df] DEFAULT 1,
    CONSTRAINT [AttendanceCorrectionRequest_pkey] PRIMARY KEY CLUSTERED ([id])
);

ALTER TABLE [dbo].[AttendanceRecordEdit] ADD [correctionRequestId] NVARCHAR(1000) NULL;

CREATE NONCLUSTERED INDEX [AttendanceCorrectionRequest_tenantId_status_createdAt_idx]
    ON [dbo].[AttendanceCorrectionRequest]([tenantId], [status], [createdAt]);

CREATE NONCLUSTERED INDEX [AttendanceCorrectionRequest_tenantId_employeeId_date_status_idx]
    ON [dbo].[AttendanceCorrectionRequest]([tenantId], [employeeId], [date], [status]);

ALTER TABLE [dbo].[AttendanceCorrectionRequest] WITH CHECK
    ADD CONSTRAINT [AttendanceCorrectionRequest_tenantId_fkey]
    FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE [dbo].[AttendanceCorrectionRequest] WITH CHECK
    ADD CONSTRAINT [AttendanceCorrectionRequest_employeeId_fkey]
    FOREIGN KEY ([employeeId]) REFERENCES [dbo].[Employee]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE [dbo].[AttendanceCorrectionRequest] WITH CHECK
    ADD CONSTRAINT [AttendanceCorrectionRequest_requestedById_fkey]
    FOREIGN KEY ([requestedById]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE [dbo].[AttendanceCorrectionRequest] WITH CHECK
    ADD CONSTRAINT [AttendanceCorrectionRequest_reviewedById_fkey]
    FOREIGN KEY ([reviewedById]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE [dbo].[AttendanceCorrectionRequest] CHECK CONSTRAINT [AttendanceCorrectionRequest_tenantId_fkey];
ALTER TABLE [dbo].[AttendanceCorrectionRequest] CHECK CONSTRAINT [AttendanceCorrectionRequest_employeeId_fkey];
ALTER TABLE [dbo].[AttendanceCorrectionRequest] CHECK CONSTRAINT [AttendanceCorrectionRequest_requestedById_fkey];
ALTER TABLE [dbo].[AttendanceCorrectionRequest] CHECK CONSTRAINT [AttendanceCorrectionRequest_reviewedById_fkey];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
