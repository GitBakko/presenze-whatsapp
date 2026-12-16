import { PrismaClient } from "@prisma/client";

const indexes = [
  { name: "Employee_tenantId_nfcUid_key", column: "nfcUid" },
  { name: "Employee_tenantId_telegramChatId_key", column: "telegramChatId" },
  { name: "Employee_tenantId_email_key", column: "email" },
  { name: "Employee_tenantId_payrollId_key", column: "payrollId" },
];

const prisma = new PrismaClient();

async function readIndex(name) {
  return prisma.$queryRawUnsafe(`
    SELECT
      i.is_unique AS isUnique,
      i.has_filter AS hasFilter,
      i.filter_definition AS filterDefinition,
      i.type_desc AS typeDesc,
      c.name AS columnName
    FROM sys.indexes i
    INNER JOIN sys.index_columns ic
      ON ic.object_id = i.object_id AND ic.index_id = i.index_id
    INNER JOIN sys.columns c
      ON c.object_id = ic.object_id AND c.column_id = ic.column_id
    WHERE i.object_id = OBJECT_ID(N'[dbo].[Employee]')
      AND i.name = N'${name}'
      AND ic.key_ordinal > 0
    ORDER BY ic.key_ordinal;
  `);
}

function matchesDefinition(rows, column) {
  const filter = rows[0]?.filterDefinition ?? "";
  const normalizedFilter = filter.replace(/[\s[\]()."]/g, "").toLowerCase();

  return rows.length === 2
    && rows.every((row) => row.isUnique && row.hasFilter && row.typeDesc === "NONCLUSTERED")
    && rows.map((row) => row.columnName).join(",") === `tenantId,${column}`
    && normalizedFilter === `${column}isnotnull`.toLowerCase();
}

async function ensureIndex({ name, column }) {
  let rows = await readIndex(name);

  if (rows.length === 0) {
    await prisma.$executeRawUnsafe(`
      CREATE UNIQUE NONCLUSTERED INDEX [${name}]
      ON [dbo].[Employee]([tenantId], [${column}])
      WHERE [${column}] IS NOT NULL;
    `);
    rows = await readIndex(name);
  }

  if (!matchesDefinition(rows, column)) {
    throw new Error(`Indice ${name} non conforme: atteso UNIQUE NONCLUSTERED (tenantId, ${column}) WHERE ${column} IS NOT NULL`);
  }

  console.log(`${name}: verificato`);
}

async function ensureUserEmployeeIndex() {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT i.is_unique AS isUnique, i.has_filter AS hasFilter, i.filter_definition AS filterDefinition,
           i.type_desc AS typeDesc, c.name AS columnName
    FROM sys.indexes i
    INNER JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
    INNER JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
    WHERE i.object_id = OBJECT_ID(N'[dbo].[User]') AND i.name = N'User_employeeId_key';
  `);
  const normalizedFilter = (rows[0]?.filterDefinition ?? "").replace(/[\s[\]()."]/g, "").toLowerCase();
  const valid = rows.length === 1
    && rows[0].isUnique && rows[0].hasFilter && rows[0].typeDesc === "NONCLUSTERED"
    && rows[0].columnName === "employeeId"
    && normalizedFilter === "employeeidisnotnull";
  if (valid) {
    console.log("User_employeeId_key: verificato");
    return;
  }
  if (rows.length > 0) {
    const constraint = await prisma.$queryRawUnsafe(`
      SELECT name FROM sys.key_constraints
      WHERE name = N'User_employeeId_key' AND parent_object_id = OBJECT_ID(N'[dbo].[User]');
    `);
    if (constraint.length > 0) {
      await prisma.$executeRawUnsafe(`ALTER TABLE [dbo].[User] DROP CONSTRAINT [User_employeeId_key]`);
    } else {
      await prisma.$executeRawUnsafe(`DROP INDEX [User_employeeId_key] ON [dbo].[User]`);
    }
  }
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE NONCLUSTERED INDEX [User_employeeId_key]
    ON [dbo].[User]([employeeId]) WHERE [employeeId] IS NOT NULL;
  `);
  console.log("User_employeeId_key: creato filtrato");
}

try {
  for (const index of indexes) {
    await ensureIndex(index);
  }
  await ensureUserEmployeeIndex();
} finally {
  await prisma.$disconnect();
}
