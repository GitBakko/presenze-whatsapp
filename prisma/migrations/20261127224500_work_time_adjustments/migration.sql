BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[LeaveRequest] ADD [contractMinutes] INT,
[effectiveMinutes] INT,
[consumption] FLOAT,
[workTimeSnapshot] NVARCHAR(MAX);

-- CreateTable
CREATE TABLE [dbo].[WorkTimeAdjustment] (
    [id] NVARCHAR(1000) NOT NULL,
    [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [WorkTimeAdjustment_tenantId_df] DEFAULT 'ePartner',
    [employeeId] NVARCHAR(1000) NOT NULL,
    [startDate] NVARCHAR(1000) NOT NULL,
    [endDate] NVARCHAR(1000) NOT NULL,
    [reductionPercent] FLOAT NOT NULL,
    [source] NVARCHAR(1000) NOT NULL CONSTRAINT [WorkTimeAdjustment_source_df] DEFAULT 'MANUAL',
    [notes] NVARCHAR(MAX),
    [createdById] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [WorkTimeAdjustment_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [version] INT NOT NULL CONSTRAINT [WorkTimeAdjustment_version_df] DEFAULT 1,
    CONSTRAINT [WorkTimeAdjustment_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [WorkTimeAdjustment_reductionPercent_chk] CHECK ([reductionPercent] >= 1 AND [reductionPercent] <= 100)
);

-- CreateTable
CREATE TABLE [dbo].[WorkTimeAdjustmentAudit] (
    [id] NVARCHAR(1000) NOT NULL,
    [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [WorkTimeAdjustmentAudit_tenantId_df] DEFAULT 'ePartner',
    [adjustmentId] NVARCHAR(1000) NOT NULL,
    [employeeId] NVARCHAR(1000) NOT NULL,
    [action] NVARCHAR(1000) NOT NULL,
    [oldValue] NVARCHAR(MAX),
    [newValue] NVARCHAR(MAX),
    [reason] NVARCHAR(MAX),
    [editedById] NVARCHAR(1000),
    [editedAt] DATETIME2 NOT NULL CONSTRAINT [WorkTimeAdjustmentAudit_editedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [WorkTimeAdjustmentAudit_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [WorkTimeAdjustment_tenantId_employeeId_startDate_endDate_idx] ON [dbo].[WorkTimeAdjustment]([tenantId], [employeeId], [startDate], [endDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [WorkTimeAdjustmentAudit_tenantId_employeeId_editedAt_idx] ON [dbo].[WorkTimeAdjustmentAudit]([tenantId], [employeeId], [editedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [WorkTimeAdjustmentAudit_adjustmentId_editedAt_idx] ON [dbo].[WorkTimeAdjustmentAudit]([adjustmentId], [editedAt]);

-- AddForeignKey
ALTER TABLE [dbo].[WorkTimeAdjustment] ADD CONSTRAINT [WorkTimeAdjustment_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[WorkTimeAdjustment] ADD CONSTRAINT [WorkTimeAdjustment_employeeId_fkey] FOREIGN KEY ([employeeId]) REFERENCES [dbo].[Employee]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[WorkTimeAdjustmentAudit] ADD CONSTRAINT [WorkTimeAdjustmentAudit_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[WorkTimeAdjustmentAudit] ADD CONSTRAINT [WorkTimeAdjustmentAudit_adjustmentId_fkey] FOREIGN KEY ([adjustmentId]) REFERENCES [dbo].[WorkTimeAdjustment]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[WorkTimeAdjustmentAudit] ADD CONSTRAINT [WorkTimeAdjustmentAudit_employeeId_fkey] FOREIGN KEY ([employeeId]) REFERENCES [dbo].[Employee]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
