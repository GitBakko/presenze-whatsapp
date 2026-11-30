ALTER TABLE [User] DROP CONSTRAINT [User_employeeId_key];
CREATE UNIQUE INDEX [User_employeeId_key] ON [User]([employeeId]) WHERE [employeeId] IS NOT NULL;

ALTER TABLE [Employee] DROP CONSTRAINT [Employee_nfcUid_key];
CREATE UNIQUE INDEX [Employee_nfcUid_key] ON [Employee]([nfcUid]) WHERE [nfcUid] IS NOT NULL;

ALTER TABLE [Employee] DROP CONSTRAINT [Employee_telegramChatId_key];
CREATE UNIQUE INDEX [Employee_telegramChatId_key] ON [Employee]([telegramChatId]) WHERE [telegramChatId] IS NOT NULL;

ALTER TABLE [Employee] DROP CONSTRAINT [Employee_email_key];
CREATE UNIQUE INDEX [Employee_email_key] ON [Employee]([email]) WHERE [email] IS NOT NULL;

ALTER TABLE [Employee] DROP CONSTRAINT [Employee_payrollId_key];
CREATE UNIQUE INDEX [Employee_payrollId_key] ON [Employee]([payrollId]) WHERE [payrollId] IS NOT NULL;
