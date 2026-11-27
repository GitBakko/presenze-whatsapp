import argparse
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

DATETIME_COLUMNS = {
    "createdAt", "updatedAt", "hireDate", "terminationDate", "terminatedAt",
    "approvedAt", "confirmedAt", "resolvedAt", "editedAt", "runAt",
    "firstSeenAt", "lastSeenAt", "receivedAt", "processedAt", "importedAt",
}

TABLES = [
    "User",
    "Employee",
    "AttendanceRecord",
    "Anomaly",
    "ExcludedName",
    "EmployeeSchedule",
    "ImportLog",
    "LeaveRequest",
    "LeaveBalance",
    "LeavePredictorRun",
    "LeavePredictorExclusion",
    "ApiKey",
    "EmployeeApiKey",
    "UnrecognizedNfc",
    "UnrecognizedTelegramChat",
    "UnrecognizedEmail",
    "EmailIngestLog",
    "PayrollImport",
    "AppSetting",
    "LeaveRequestEdit",
    "AttendanceRecordEdit",
]


def sql_value(value, column):
    if value is None:
        return "NULL"
    if isinstance(value, (int, float)) and column in DATETIME_COLUMNS:
        dt = datetime.fromtimestamp(value / 1000, tz=timezone.utc)
        return f"N'{dt.strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3]}'"
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    return "N'" + str(value).replace("'", "''") + "'"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    connection = sqlite3.connect(f"file:{Path(args.sqlite).as_posix()}?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    counts = {}
    statements = [
        "SET NOCOUNT ON;",
        "SET XACT_ABORT ON;",
        "SET QUOTED_IDENTIFIER ON;",
        "BEGIN TRANSACTION;",
        'CREATE TABLE #UserEmployeeLinks (id NVARCHAR(36), employeeId NVARCHAR(36) NULL);',
        'CREATE TABLE #EmployeeTerminatedLinks (id NVARCHAR(36), terminatedById NVARCHAR(36) NULL);',
        'UPDATE [User] SET [employeeId] = NULL;',
        'UPDATE [Employee] SET [terminatedById] = NULL;',
    ]

    for row in connection.execute("SELECT id, employeeId FROM [User] WHERE employeeId IS NOT NULL"):
        statements.append(f"INSERT INTO #UserEmployeeLinks VALUES ({sql_value(row['id'], 'id')}, {sql_value(row['employeeId'], 'employeeId')});")
    for row in connection.execute("SELECT id, terminatedById FROM [Employee] WHERE terminatedById IS NOT NULL"):
        statements.append(f"INSERT INTO #EmployeeTerminatedLinks VALUES ({sql_value(row['id'], 'id')}, {sql_value(row['terminatedById'], 'terminatedById')});")

    for table in reversed(TABLES):
        statements.append(f'DELETE FROM [{table}];')

    for table in TABLES:
        columns = [row[1] for row in connection.execute(f'PRAGMA table_info("{table}")')]
        quoted_columns = ", ".join(f'[{column}]' for column in columns)
        rows = list(connection.execute(f'SELECT * FROM "{table}"'))
        counts[table] = len(rows)
        for row in rows:
            values = ", ".join(
                "NULL" if (table == "User" and column == "employeeId") or
                (table == "Employee" and column == "terminatedById")
                else sql_value(row[column], column)
                for column in columns
            )
            statements.append(f'INSERT INTO [{table}] ({quoted_columns}) VALUES ({values});')

    statements.extend([
        'UPDATE [User] SET [employeeId] = (SELECT l.employeeId FROM #UserEmployeeLinks AS l WHERE l.id = [User].id);',
        'UPDATE [Employee] SET [terminatedById] = (SELECT l.terminatedById FROM #EmployeeTerminatedLinks AS l WHERE l.id = [Employee].id);',
        'DROP TABLE #UserEmployeeLinks;',
        'DROP TABLE #EmployeeTerminatedLinks;',
        "COMMIT TRANSACTION;",
    ])

    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(statements) + "\n", encoding="utf-8")
    print(f"Generated {output} with {sum(counts.values())} rows")
    for table, count in counts.items():
        print(f"{table}: {count}")


if __name__ == "__main__":
    main()
