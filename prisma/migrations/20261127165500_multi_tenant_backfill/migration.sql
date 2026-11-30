INSERT INTO [dbo].[TenantMembership] ([id], [tenantId], [userId], [employeeId], [role], [active])
SELECT CONCAT('m_', [id]), 'ePartner', [id], [employeeId], CASE WHEN [role] = 'ADMIN' THEN 'OWNER' ELSE 'EMPLOYEE' END, 1
FROM [dbo].[User];

UPDATE [dbo].[User] SET [platformRole] = CASE WHEN [email] = 'admin@epartner.it' THEN 'ROOT' ELSE 'USER' END;
