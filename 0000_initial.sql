CREATE TABLE employees (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, rate INTEGER NOT NULL CHECK(rate>=0), active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE shifts (id TEXT PRIMARY KEY, owner TEXT NOT NULL, employee_id TEXT NOT NULL REFERENCES employees(id), day TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, break_minutes INTEGER NOT NULL CHECK(break_minutes>=0));
--> statement-breakpoint
CREATE TABLE attendance (id TEXT PRIMARY KEY, owner TEXT NOT NULL, employee_id TEXT NOT NULL REFERENCES employees(id), clock_in TEXT NOT NULL, clock_out TEXT, break_minutes INTEGER NOT NULL DEFAULT 0, rate INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX employees_owner ON employees(owner);
--> statement-breakpoint
CREATE INDEX shifts_owner_day ON shifts(owner,day);
--> statement-breakpoint
CREATE INDEX attendance_owner_clock ON attendance(owner,clock_in);
--> statement-breakpoint
CREATE UNIQUE INDEX one_open_clock ON attendance(owner,employee_id) WHERE clock_out IS NULL;
