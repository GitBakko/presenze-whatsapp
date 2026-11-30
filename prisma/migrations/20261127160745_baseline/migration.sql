-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "employeeId" TEXT,
    "receiveLeaveNotifications" BOOLEAN NOT NULL DEFAULT true,
    "receiveMonthlyReport" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "displayName" TEXT,
    "avatarUrl" TEXT,
    "aliases" TEXT NOT NULL DEFAULT '[]',
    "hireDate" DATETIME,
    "contractType" TEXT NOT NULL DEFAULT 'FULL_TIME',
    "nfcUid" TEXT,
    "telegramChatId" TEXT,
    "telegramUsername" TEXT,
    "email" TEXT,
    "payrollId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "terminationDate" DATETIME,
    "terminationReason" TEXT,
    "terminatedById" TEXT,
    "terminatedAt" DATETIME,
    "leavePredictorEnabled" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Employee_terminatedById_fkey" FOREIGN KEY ("terminatedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AttendanceRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "declaredTime" TEXT NOT NULL,
    "messageTime" TEXT NOT NULL,
    "rawMessage" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'PARSED',
    "isManual" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AttendanceRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Anomaly" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" DATETIME,
    "resolvedById" TEXT,
    "resolution" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Anomaly_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Anomaly_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExcludedName" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "EmployeeSchedule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "block1Start" TEXT,
    "block1End" TEXT,
    "block2Start" TEXT,
    "block2End" TEXT,
    CONSTRAINT "EmployeeSchedule_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ImportLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "filename" TEXT NOT NULL,
    "recordsImported" INTEGER NOT NULL,
    "recordsSkipped" INTEGER NOT NULL,
    "errors" TEXT NOT NULL DEFAULT '[]',
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LeaveRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "hours" REAL,
    "timeSlots" TEXT,
    "sickProtocol" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "source" TEXT NOT NULL DEFAULT 'MANAGER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "version" INTEGER NOT NULL DEFAULT 0,
    "confirmedAt" DATETIME,
    "confirmedById" TEXT,
    CONSTRAINT "LeaveRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeaveRequest_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeaveBalance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "vacationAccrued" REAL NOT NULL DEFAULT 0,
    "vacationUsed" REAL NOT NULL DEFAULT 0,
    "vacationCarryOver" REAL NOT NULL DEFAULT 0,
    "vacationAccrualAdjust" REAL NOT NULL DEFAULT 0,
    "rolAccrued" REAL NOT NULL DEFAULT 0,
    "rolUsed" REAL NOT NULL DEFAULT 0,
    "rolCarryOver" REAL NOT NULL DEFAULT 0,
    "rolAccrualAdjust" REAL NOT NULL DEFAULT 0,
    "sickDays" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "LeaveBalance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeavePredictorRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "triggeredById" TEXT,
    "trigger" TEXT NOT NULL,
    "runAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "year" INTEGER NOT NULL,
    "payload" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "LeavePredictorExclusion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeavePredictorExclusion_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "keyHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "EmployeeApiKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "keyHash" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmployeeApiKey_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UnrecognizedNfc" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "uid" TEXT NOT NULL,
    "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "UnrecognizedTelegramChat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chatId" TEXT NOT NULL,
    "username" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 1
);

-- CreateTable
CREATE TABLE "UnrecognizedEmail" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fromAddress" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "snippet" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 1
);

-- CreateTable
CREATE TABLE "EmailIngestLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "messageId" TEXT NOT NULL,
    "fromAddress" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "errorDetail" TEXT,
    "leaveRequestId" TEXT,
    "processedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PayrollImport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "sourceMonth" TEXT NOT NULL,
    "totalEmployees" INTEGER NOT NULL,
    "matchedEmployees" INTEGER NOT NULL,
    "skippedEmployees" INTEGER NOT NULL,
    "orphanEmployees" INTEGER NOT NULL,
    "payload" TEXT NOT NULL,
    CONSTRAINT "PayrollImport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "LeaveRequestEdit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leaveId" TEXT NOT NULL,
    "editedById" TEXT NOT NULL,
    "editedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "oldType" TEXT,
    "oldStartDate" TEXT,
    "oldEndDate" TEXT,
    "oldHours" REAL,
    "oldTimeSlots" TEXT,
    "oldSickProtocol" TEXT,
    "oldNotes" TEXT,
    "oldStatus" TEXT,
    "newType" TEXT,
    "newStartDate" TEXT,
    "newEndDate" TEXT,
    "newHours" REAL,
    "newTimeSlots" TEXT,
    "newSickProtocol" TEXT,
    "newNotes" TEXT,
    "newStatus" TEXT,
    "reason" TEXT,
    "changedFields" TEXT NOT NULL,
    CONSTRAINT "LeaveRequestEdit_leaveId_fkey" FOREIGN KEY ("leaveId") REFERENCES "LeaveRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeaveRequestEdit_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AttendanceRecordEdit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recordId" TEXT,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "editedById" TEXT NOT NULL,
    "editedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action" TEXT NOT NULL,
    "oldType" TEXT,
    "oldDeclaredTime" TEXT,
    "oldDate" TEXT,
    "newType" TEXT,
    "newDeclaredTime" TEXT,
    "newDate" TEXT,
    "reason" TEXT,
    "source" TEXT NOT NULL,
    "changedFields" TEXT NOT NULL DEFAULT '[]',
    CONSTRAINT "AttendanceRecordEdit_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeId_key" ON "User"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_name_key" ON "Employee"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_nfcUid_key" ON "Employee"("nfcUid");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_telegramChatId_key" ON "Employee"("telegramChatId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_email_key" ON "Employee"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_payrollId_key" ON "Employee"("payrollId");

-- CreateIndex
CREATE INDEX "AttendanceRecord_employeeId_date_idx" ON "AttendanceRecord"("employeeId", "date");

-- CreateIndex
CREATE INDEX "AttendanceRecord_date_type_idx" ON "AttendanceRecord"("date", "type");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceRecord_employeeId_date_type_declaredTime_key" ON "AttendanceRecord"("employeeId", "date", "type", "declaredTime");

-- CreateIndex
CREATE INDEX "Anomaly_employeeId_date_idx" ON "Anomaly"("employeeId", "date");

-- CreateIndex
CREATE INDEX "Anomaly_resolved_idx" ON "Anomaly"("resolved");

-- CreateIndex
CREATE UNIQUE INDEX "ExcludedName_name_key" ON "ExcludedName"("name");

-- CreateIndex
CREATE INDEX "EmployeeSchedule_employeeId_idx" ON "EmployeeSchedule"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSchedule_employeeId_dayOfWeek_key" ON "EmployeeSchedule"("employeeId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "LeaveRequest_employeeId_startDate_idx" ON "LeaveRequest"("employeeId", "startDate");

-- CreateIndex
CREATE INDEX "LeaveRequest_employeeId_endDate_idx" ON "LeaveRequest"("employeeId", "endDate");

-- CreateIndex
CREATE INDEX "LeaveRequest_status_idx" ON "LeaveRequest"("status");

-- CreateIndex
CREATE INDEX "LeaveRequest_source_confirmedAt_idx" ON "LeaveRequest"("source", "confirmedAt");

-- CreateIndex
CREATE INDEX "LeaveBalance_employeeId_idx" ON "LeaveBalance"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalance_employeeId_year_key" ON "LeaveBalance"("employeeId", "year");

-- CreateIndex
CREATE INDEX "LeavePredictorRun_runAt_idx" ON "LeavePredictorRun"("runAt");

-- CreateIndex
CREATE INDEX "LeavePredictorExclusion_employeeId_idx" ON "LeavePredictorExclusion"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "LeavePredictorExclusion_employeeId_date_key" ON "LeavePredictorExclusion"("employeeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeApiKey_keyHash_key" ON "EmployeeApiKey"("keyHash");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeApiKey_employeeId_key" ON "EmployeeApiKey"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "UnrecognizedNfc_uid_key" ON "UnrecognizedNfc"("uid");

-- CreateIndex
CREATE INDEX "UnrecognizedNfc_lastSeenAt_idx" ON "UnrecognizedNfc"("lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "UnrecognizedTelegramChat_chatId_key" ON "UnrecognizedTelegramChat"("chatId");

-- CreateIndex
CREATE INDEX "UnrecognizedTelegramChat_lastSeenAt_idx" ON "UnrecognizedTelegramChat"("lastSeenAt");

-- CreateIndex
CREATE INDEX "UnrecognizedEmail_receivedAt_idx" ON "UnrecognizedEmail"("receivedAt");

-- CreateIndex
CREATE INDEX "UnrecognizedEmail_fromAddress_idx" ON "UnrecognizedEmail"("fromAddress");

-- CreateIndex
CREATE UNIQUE INDEX "EmailIngestLog_messageId_key" ON "EmailIngestLog"("messageId");

-- CreateIndex
CREATE INDEX "EmailIngestLog_processedAt_idx" ON "EmailIngestLog"("processedAt");

-- CreateIndex
CREATE INDEX "EmailIngestLog_fromAddress_idx" ON "EmailIngestLog"("fromAddress");

-- CreateIndex
CREATE INDEX "EmailIngestLog_status_idx" ON "EmailIngestLog"("status");

-- CreateIndex
CREATE INDEX "PayrollImport_year_idx" ON "PayrollImport"("year");

-- CreateIndex
CREATE INDEX "PayrollImport_fileHash_idx" ON "PayrollImport"("fileHash");

-- CreateIndex
CREATE INDEX "PayrollImport_createdAt_idx" ON "PayrollImport"("createdAt");

-- CreateIndex
CREATE INDEX "LeaveRequestEdit_leaveId_editedAt_idx" ON "LeaveRequestEdit"("leaveId", "editedAt");

-- CreateIndex
CREATE INDEX "LeaveRequestEdit_editedById_idx" ON "LeaveRequestEdit"("editedById");

-- CreateIndex
CREATE INDEX "AttendanceRecordEdit_employeeId_date_idx" ON "AttendanceRecordEdit"("employeeId", "date");

-- CreateIndex
CREATE INDEX "AttendanceRecordEdit_recordId_idx" ON "AttendanceRecordEdit"("recordId");

-- CreateIndex
CREATE INDEX "AttendanceRecordEdit_editedById_idx" ON "AttendanceRecordEdit"("editedById");
