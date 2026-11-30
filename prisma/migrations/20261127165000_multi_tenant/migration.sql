BEGIN TRY

BEGIN TRAN;

-- DropIndex
ALTER TABLE [dbo].[AttendanceRecord] DROP CONSTRAINT [AttendanceRecord_employeeId_date_type_declaredTime_key];

-- DropIndex
ALTER TABLE [dbo].[EmailIngestLog] DROP CONSTRAINT [EmailIngestLog_messageId_key];

-- DropIndex
ALTER TABLE [dbo].[Employee] DROP CONSTRAINT [Employee_name_key];

-- DropIndex
ALTER TABLE [dbo].[EmployeeSchedule] DROP CONSTRAINT [EmployeeSchedule_employeeId_dayOfWeek_key];

-- DropIndex
ALTER TABLE [dbo].[ExcludedName] DROP CONSTRAINT [ExcludedName_name_key];

-- DropIndex
ALTER TABLE [dbo].[LeaveBalance] DROP CONSTRAINT [LeaveBalance_employeeId_year_key];

-- DropIndex
ALTER TABLE [dbo].[LeavePredictorExclusion] DROP CONSTRAINT [LeavePredictorExclusion_employeeId_date_key];

-- DropIndex
ALTER TABLE [dbo].[UnrecognizedNfc] DROP CONSTRAINT [UnrecognizedNfc_uid_key];

-- DropIndex
ALTER TABLE [dbo].[UnrecognizedTelegramChat] DROP CONSTRAINT [UnrecognizedTelegramChat_chatId_key];

-- AlterTable
ALTER TABLE [dbo].[Anomaly] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [Anomaly_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[ApiKey] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [ApiKey_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[AppSetting] DROP CONSTRAINT [AppSetting_pkey];
ALTER TABLE [dbo].[AppSetting] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [AppSetting_tenantId_df] DEFAULT 'ePartner';
ALTER TABLE [dbo].[AppSetting] ADD CONSTRAINT AppSetting_pkey PRIMARY KEY CLUSTERED ([tenantId],[key]);

-- AlterTable
ALTER TABLE [dbo].[AttendanceRecord] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [AttendanceRecord_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[AttendanceRecordEdit] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [AttendanceRecordEdit_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[EmailIngestLog] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [EmailIngestLog_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[Employee] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [Employee_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[EmployeeApiKey] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [EmployeeApiKey_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[EmployeeSchedule] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [EmployeeSchedule_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[ExcludedName] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [ExcludedName_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[ImportLog] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [ImportLog_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[LeaveBalance] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [LeaveBalance_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[LeavePredictorExclusion] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [LeavePredictorExclusion_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[LeavePredictorRun] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [LeavePredictorRun_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[LeaveRequest] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [LeaveRequest_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[LeaveRequestEdit] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [LeaveRequestEdit_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[PayrollImport] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [PayrollImport_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[UnrecognizedEmail] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [UnrecognizedEmail_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[UnrecognizedNfc] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [UnrecognizedNfc_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[UnrecognizedTelegramChat] ADD [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [UnrecognizedTelegramChat_tenantId_df] DEFAULT 'ePartner';

-- AlterTable
ALTER TABLE [dbo].[User] ADD [platformRole] NVARCHAR(1000) NOT NULL CONSTRAINT [User_platformRole_df] DEFAULT 'USER';

-- CreateTable
CREATE TABLE [dbo].[Tenant] (
    [id] NVARCHAR(1000) NOT NULL,
    [slug] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [Tenant_status_df] DEFAULT 'ACTIVE',
    [timezone] NVARCHAR(1000) NOT NULL CONSTRAINT [Tenant_timezone_df] DEFAULT 'Europe/Rome',
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Tenant_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Tenant_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Tenant_slug_key] UNIQUE NONCLUSTERED ([slug])
);

-- CreateTable
CREATE TABLE [dbo].[TenantMembership] (
    [id] NVARCHAR(1000) NOT NULL,
    [tenantId] NVARCHAR(1000) NOT NULL CONSTRAINT [TenantMembership_tenantId_df] DEFAULT 'ePartner',
    [userId] NVARCHAR(1000) NOT NULL,
    [employeeId] NVARCHAR(1000),
    [role] NVARCHAR(1000) NOT NULL,
    [active] BIT NOT NULL CONSTRAINT [TenantMembership_active_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [TenantMembership_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [TenantMembership_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [TenantMembership_tenantId_userId_key] UNIQUE NONCLUSTERED ([tenantId],[userId])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [TenantMembership_userId_active_idx] ON [dbo].[TenantMembership]([userId], [active]);

-- CreateIndex
ALTER TABLE [dbo].[AttendanceRecord] ADD CONSTRAINT [AttendanceRecord_tenantId_employeeId_date_type_declaredTime_key] UNIQUE NONCLUSTERED ([tenantId], [employeeId], [date], [type], [declaredTime]);

-- CreateIndex
ALTER TABLE [dbo].[EmailIngestLog] ADD CONSTRAINT [EmailIngestLog_tenantId_messageId_key] UNIQUE NONCLUSTERED ([tenantId], [messageId]);

-- CreateIndex
ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_tenantId_name_key] UNIQUE NONCLUSTERED ([tenantId], [name]);

-- CreateIndex
ALTER TABLE [dbo].[EmployeeApiKey] ADD CONSTRAINT [EmployeeApiKey_tenantId_employeeId_key] UNIQUE NONCLUSTERED ([tenantId], [employeeId]);

-- CreateIndex
ALTER TABLE [dbo].[EmployeeSchedule] ADD CONSTRAINT [EmployeeSchedule_tenantId_employeeId_dayOfWeek_key] UNIQUE NONCLUSTERED ([tenantId], [employeeId], [dayOfWeek]);

-- CreateIndex
ALTER TABLE [dbo].[ExcludedName] ADD CONSTRAINT [ExcludedName_tenantId_name_key] UNIQUE NONCLUSTERED ([tenantId], [name]);

-- CreateIndex
ALTER TABLE [dbo].[LeaveBalance] ADD CONSTRAINT [LeaveBalance_tenantId_employeeId_year_key] UNIQUE NONCLUSTERED ([tenantId], [employeeId], [year]);

-- CreateIndex
ALTER TABLE [dbo].[LeavePredictorExclusion] ADD CONSTRAINT [LeavePredictorExclusion_tenantId_employeeId_date_key] UNIQUE NONCLUSTERED ([tenantId], [employeeId], [date]);

-- CreateIndex
ALTER TABLE [dbo].[UnrecognizedNfc] ADD CONSTRAINT [UnrecognizedNfc_tenantId_uid_key] UNIQUE NONCLUSTERED ([tenantId], [uid]);

-- CreateIndex
ALTER TABLE [dbo].[UnrecognizedTelegramChat] ADD CONSTRAINT [UnrecognizedTelegramChat_tenantId_chatId_key] UNIQUE NONCLUSTERED ([tenantId], [chatId]);

-- CreateIndex

-- Optional unique fields remain nullable in every tenant
DROP INDEX [Employee_nfcUid_key] ON [dbo].[Employee];
CREATE UNIQUE NONCLUSTERED INDEX [Employee_tenantId_nfcUid_key] ON [dbo].[Employee]([tenantId], [nfcUid]) WHERE [nfcUid] IS NOT NULL;
DROP INDEX [Employee_telegramChatId_key] ON [dbo].[Employee];
CREATE UNIQUE NONCLUSTERED INDEX [Employee_tenantId_telegramChatId_key] ON [dbo].[Employee]([tenantId], [telegramChatId]) WHERE [telegramChatId] IS NOT NULL;
DROP INDEX [Employee_email_key] ON [dbo].[Employee];
CREATE UNIQUE NONCLUSTERED INDEX [Employee_tenantId_email_key] ON [dbo].[Employee]([tenantId], [email]) WHERE [email] IS NOT NULL;
DROP INDEX [Employee_payrollId_key] ON [dbo].[Employee];
CREATE UNIQUE NONCLUSTERED INDEX [Employee_tenantId_payrollId_key] ON [dbo].[Employee]([tenantId], [payrollId]) WHERE [payrollId] IS NOT NULL;

INSERT INTO [dbo].[Tenant] ([id], [slug], [name], [status], [timezone])
VALUES ('ePartner', 'epartner', 'ePartner', 'ACTIVE', 'Europe/Rome');

-- AddForeignKey
ALTER TABLE [dbo].[TenantMembership] ADD CONSTRAINT [TenantMembership_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[TenantMembership] ADD CONSTRAINT [TenantMembership_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[User]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[TenantMembership] ADD CONSTRAINT [TenantMembership_employeeId_fkey] FOREIGN KEY ([employeeId]) REFERENCES [dbo].[Employee]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AttendanceRecord] ADD CONSTRAINT [AttendanceRecord_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Anomaly] ADD CONSTRAINT [Anomaly_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ExcludedName] ADD CONSTRAINT [ExcludedName_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[EmployeeSchedule] ADD CONSTRAINT [EmployeeSchedule_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ImportLog] ADD CONSTRAINT [ImportLog_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[LeaveRequest] ADD CONSTRAINT [LeaveRequest_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[LeaveBalance] ADD CONSTRAINT [LeaveBalance_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[LeavePredictorRun] ADD CONSTRAINT [LeavePredictorRun_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[LeavePredictorExclusion] ADD CONSTRAINT [LeavePredictorExclusion_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ApiKey] ADD CONSTRAINT [ApiKey_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[EmployeeApiKey] ADD CONSTRAINT [EmployeeApiKey_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[UnrecognizedNfc] ADD CONSTRAINT [UnrecognizedNfc_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[UnrecognizedTelegramChat] ADD CONSTRAINT [UnrecognizedTelegramChat_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[UnrecognizedEmail] ADD CONSTRAINT [UnrecognizedEmail_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[EmailIngestLog] ADD CONSTRAINT [EmailIngestLog_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[PayrollImport] ADD CONSTRAINT [PayrollImport_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AppSetting] ADD CONSTRAINT [AppSetting_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[LeaveRequestEdit] ADD CONSTRAINT [LeaveRequestEdit_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AttendanceRecordEdit] ADD CONSTRAINT [AttendanceRecordEdit_tenantId_fkey] FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

