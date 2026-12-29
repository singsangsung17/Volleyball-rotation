export const SHARE_TABLES = [
  `CREATE TABLE IF NOT EXISTS shared_team (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    seq BIGINT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin`,
  `CREATE TABLE IF NOT EXISTS shared_member (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    team_id VARCHAR(64) NOT NULL,
    name VARCHAR(64) NOT NULL,
    role VARCHAR(16) NOT NULL,
    player_id VARCHAR(64) NULL,
    token_hash CHAR(64) NOT NULL,
    created_at BIGINT NOT NULL,
    joined_at BIGINT NULL,
    revoked_at BIGINT NULL,
    UNIQUE KEY uq_member_token (token_hash),
    KEY ix_member_team (team_id),
    CONSTRAINT fk_member_team FOREIGN KEY (team_id) REFERENCES shared_team (id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin`,
  `CREATE TABLE IF NOT EXISTS shared_item (
    team_id VARCHAR(64) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    item_id VARCHAR(120) NOT NULL,
    body JSON NULL,
    seq BIGINT NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    editor_id VARCHAR(64) NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (team_id, kind, item_id),
    KEY ix_item_seq (team_id, seq),
    CONSTRAINT fk_item_team FOREIGN KEY (team_id) REFERENCES shared_team (id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin`,
  `CREATE TABLE IF NOT EXISTS shared_history (
    team_id VARCHAR(64) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    item_id VARCHAR(120) NOT NULL,
    seq BIGINT NOT NULL,
    body JSON NULL,
    editor_id VARCHAR(64) NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (team_id, kind, item_id, seq),
    CONSTRAINT fk_history_team FOREIGN KEY (team_id) REFERENCES shared_team (id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin`,
];
