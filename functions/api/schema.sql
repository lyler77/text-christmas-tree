CREATE TABLE IF NOT EXISTS trees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id VARCHAR(32) NOT NULL UNIQUE,
  title VARCHAR(80) NOT NULL,
  mode VARCHAR(16) NOT NULL CHECK (mode IN ('collect', 'gift')),
  recipient_name VARCHAR(40),
  theme VARCHAR(16) NOT NULL CHECK (theme IN ('forest', 'cabin', 'square')),
  owner_token_hash CHAR(64) NOT NULL,
  reader_token_hash CHAR(64) NOT NULL,
  accepting_wishes BOOLEAN NOT NULL DEFAULT TRUE,
  next_branch_slot INTEGER NOT NULL DEFAULT 0 CHECK (next_branch_slot >= 0),
  reveal_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wishes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  sender_name VARCHAR(40) NOT NULL,
  content VARCHAR(1000) NOT NULL,
  envelope_style VARCHAR(24) NOT NULL,
  branch_slot INTEGER NOT NULL CHECK (branch_slot >= 0),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tree_id, branch_slot)
);

CREATE INDEX IF NOT EXISTS idx_wishes_tree_created
  ON wishes (tree_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wishes_tree_active
  ON wishes (tree_id, branch_slot)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key CHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_window
  ON rate_limit_buckets (window_started_at);
