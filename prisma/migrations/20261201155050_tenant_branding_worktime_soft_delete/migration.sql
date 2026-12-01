BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[Tenant] ADD [accentColor] NVARCHAR(1000),
[faviconUrl] NVARCHAR(1000),
[logoDarkUrl] NVARCHAR(1000),
[logoUrl] NVARCHAR(1000);

ALTER TABLE [dbo].[WorkTimeAdjustment] ADD [deletedAt] DATETIME2,
[deletedById] NVARCHAR(1000),
[deletionReason] TEXT;

CREATE NONCLUSTERED INDEX [WorkTimeAdjustment_tenantId_employeeId_deletedAt_idx] ON [dbo].[WorkTimeAdjustment]([tenantId], [employeeId], [deletedAt]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
