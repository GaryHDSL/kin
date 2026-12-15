-- Run these statements using a trusted SQLite administration tool.
-- Replace the email with the verified agent's exact account email.
-- Do not expose database write access through a public webpage.

-- Approve an agent after identity and agency checks:
UPDATE profiles SET role = 'agent', updated_at = CURRENT_TIMESTAMP
WHERE email = 'verified-agent@example.com';

UPDATE agent_applications
SET status = 'approved'
WHERE user_id = (SELECT id FROM profiles WHERE email = 'verified-agent@example.com');

-- Publish a listing only after verifying owner/agent authority and listing details:
UPDATE properties
SET status = 'published', updated_at = CURRENT_TIMESTAMP
WHERE id = 1;

-- Unpublish a listing if it is no longer available or requires review:
UPDATE properties
SET status = 'archived', updated_at = CURRENT_TIMESTAMP
WHERE id = 1;
