BEGIN TRY

BEGIN TRAN;

CREATE TABLE [dbo].[PayrollImportProfile] (
    [tenantId] NVARCHAR(1000) NOT NULL,
    [id] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [config] NVARCHAR(MAX) NOT NULL,
    [isDefault] BIT NOT NULL CONSTRAINT [PayrollImportProfile_isDefault_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [PayrollImportProfile_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [PayrollImportProfile_pkey] PRIMARY KEY CLUSTERED ([id])
);

ALTER TABLE [dbo].[PayrollImport] ADD
    [profileId] NVARCHAR(1000) NULL,
    [profileName] NVARCHAR(1000) NULL;

CREATE UNIQUE NONCLUSTERED INDEX [PayrollImportProfile_tenantId_name_key]
    ON [dbo].[PayrollImportProfile]([tenantId], [name]);

CREATE NONCLUSTERED INDEX [PayrollImportProfile_tenantId_isDefault_idx]
    ON [dbo].[PayrollImportProfile]([tenantId], [isDefault]);

ALTER TABLE [dbo].[PayrollImportProfile] WITH CHECK
    ADD CONSTRAINT [PayrollImportProfile_tenantId_fkey]
    FOREIGN KEY ([tenantId]) REFERENCES [dbo].[Tenant]([id])
    ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE [dbo].[PayrollImportProfile] CHECK CONSTRAINT [PayrollImportProfile_tenantId_fkey];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
