-- Add leave allowance tracking fields to users
ALTER TABLE "User"
  ADD COLUMN "annualLeaveAllowanceMinutes" INTEGER NOT NULL DEFAULT 12480,
  ADD COLUMN "carryOverLeaveMinutes" INTEGER NOT NULL DEFAULT 0;
