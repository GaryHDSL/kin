-- Private one-to-one messaging between KIN members.
BEGIN;
CREATE TABLE IF NOT EXISTS direct_conversations (
  id TEXT PRIMARY KEY,
  participant_one TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  participant_two TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (participant_one <> participant_two),
  CHECK (participant_one < participant_two),
  UNIQUE (participant_one, participant_two)
);
CREATE TABLE IF NOT EXISTS direct_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES direct_conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_direct_messages_conversation ON direct_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_direct_messages_sender ON direct_messages(sender_id, created_at DESC);
COMMIT;
