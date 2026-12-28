-- Permit verified professional engineers to create KIN accounts.
-- Existing users and roles are preserved.
BEGIN;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('client','agent','engineer','admin'));
COMMIT;
