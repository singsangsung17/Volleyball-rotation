CREATE TABLE IF NOT EXISTS team (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  seq INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  mode VARCHAR(32) NULL,
  slot_rot TINYINT NULL,
  back_mode VARCHAR(16) NULL,
  recv_mode VARCHAR(8) NULL,
  libero_player_id VARCHAR(64) NULL,
  pri JSON NULL,
  tweaks JSON NULL,
  extra JSON NULL,
  content_hash CHAR(64) NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS player (
  team_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  seq INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(16) NOT NULL,
  is_libero BOOLEAN NULL,
  first_wish VARCHAR(16) NULL,
  second_wish VARCHAR(16) NULL,
  jersey_no SMALLINT NULL,
  height_cm DOUBLE NULL,
  reach_cm DOUBLE NULL,
  jump_cm DOUBLE NULL,
  flex_cm DOUBLE NULL,
  sprint_sec DOUBLE NULL,
  hand VARCHAR(8) NULL,
  defend_steps TINYINT NULL,
  note VARCHAR(255) NULL,
  back_position VARCHAR(16) NULL,
  extra JSON NULL,
  PRIMARY KEY (team_id, id),
  CONSTRAINT fk_player_team FOREIGN KEY (team_id) REFERENCES team (id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS player_ability (
  team_id VARCHAR(64) NOT NULL,
  player_id VARCHAR(64) NOT NULL,
  item VARCHAR(16) NOT NULL,
  level TINYINT NOT NULL,
  PRIMARY KEY (team_id, player_id, item),
  CONSTRAINT fk_ability_player FOREIGN KEY (team_id, player_id) REFERENCES player (team_id, id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS lineup_slot (
  team_id VARCHAR(64) NOT NULL,
  zone TINYINT NOT NULL,
  player_id VARCHAR(64) NULL,
  PRIMARY KEY (team_id, zone),
  CONSTRAINT fk_slot_team FOREIGN KEY (team_id) REFERENCES team (id) ON DELETE CASCADE,
  CONSTRAINT fk_slot_player FOREIGN KEY (team_id, player_id) REFERENCES player (team_id, id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS anchor_point (
  team_id VARCHAR(64) NOT NULL,
  scene VARCHAR(8) NOT NULL,
  formation VARCHAR(32) NOT NULL,
  variant VARCHAR(8) NOT NULL,
  direction VARCHAR(8) NOT NULL,
  slot VARCHAR(8) NOT NULL,
  x DOUBLE NOT NULL,
  y DOUBLE NOT NULL,
  PRIMARY KEY (team_id, scene, formation, variant, direction, slot),
  CONSTRAINT fk_anchor_team FOREIGN KEY (team_id) REFERENCES team (id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS game (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  seq INT NOT NULL,
  team_id VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  game_date DATE NOT NULL,
  opponent VARCHAR(255) NOT NULL,
  kind VARCHAR(32) NOT NULL,
  best_of SMALLINT NOT NULL,
  video_url TEXT NULL,
  extra JSON NULL,
  KEY idx_game_team (team_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS game_set (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  seq INT NOT NULL,
  is_live BOOLEAN NOT NULL,
  game_id VARCHAR(64) NULL,
  set_no SMALLINT NULL,
  target_score SMALLINT NULL,
  input_mode VARCHAR(8) NULL,
  video_url TEXT NULL,
  team_id VARCHAR(64) NULL,
  team_name VARCHAR(255) NULL,
  name VARCHAR(255) NULL,
  our_score INT NOT NULL,
  their_score INT NOT NULL,
  started_at BIGINT NULL,
  ended_at BIGINT NULL,
  live_state JSON NULL,
  extra JSON NULL,
  content_hash CHAR(64) NOT NULL,
  KEY idx_set_team (team_id),
  KEY idx_set_game (game_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS set_player (
  set_id BIGINT NOT NULL,
  player_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  PRIMARY KEY (set_id, player_id),
  CONSTRAINT fk_set_player_set FOREIGN KEY (set_id) REFERENCES game_set (id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS rally (
  set_id BIGINT NOT NULL,
  seq INT NOT NULL,
  rotation TINYINT NOT NULL,
  we_serve BOOLEAN NOT NULL,
  server_player_id VARCHAR(64) NULL,
  serve_count INT NULL,
  we_won BOOLEAN NOT NULL,
  end_reason VARCHAR(32) NULL,
  key_player_id VARCHAR(64) NULL,
  key_player_asked BOOLEAN NOT NULL,
  first_ball VARCHAR(8) NULL,
  first_player_id VARCHAR(64) NULL,
  video_id VARCHAR(32) NULL,
  video_sec DOUBLE NULL,
  ended_at BIGINT NULL,
  block_touches INT NULL,
  block_player_id VARCHAR(64) NULL,
  attack_skips INT NULL,
  extra JSON NULL,
  PRIMARY KEY (set_id, seq),
  CONSTRAINT fk_rally_set FOREIGN KEY (set_id) REFERENCES game_set (id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS rally_mark (
  set_id BIGINT NOT NULL,
  rally_seq INT NOT NULL,
  seq INT NOT NULL,
  phase VARCHAR(16) NULL,
  kind VARCHAR(8) NOT NULL,
  direction VARCHAR(8) NULL,
  player_id VARCHAR(64) NULL,
  x DOUBLE NULL,
  y DOUBLE NULL,
  extra JSON NULL,
  PRIMARY KEY (set_id, rally_seq, seq),
  CONSTRAINT fk_mark_rally FOREIGN KEY (set_id, rally_seq) REFERENCES rally (set_id, seq) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE IF NOT EXISTS app_state (
  id TINYINT NOT NULL PRIMARY KEY,
  save_version INT NOT NULL,
  revision INT NOT NULL DEFAULT 1,
  active_team_id VARCHAR(64) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
