CREATE TABLE profiles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    school TEXT,
    class_name TEXT,
    birth_date TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE meets (
    id TEXT PRIMARY KEY NOT NULL,
    event_date TEXT NOT NULL,
    location TEXT NOT NULL CHECK (length(trim(location)) > 0),
    name TEXT
);

CREATE TABLE results (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    meet_id TEXT REFERENCES meets(id) ON DELETE RESTRICT,
    event_date TEXT NOT NULL,
    is_training INTEGER NOT NULL CHECK (is_training IN (0, 1)),
    distance_m INTEGER NOT NULL CHECK (distance_m > 0),
    stroke TEXT NOT NULL CHECK (stroke IN ('freestyle', 'backstroke', 'breaststroke', 'butterfly', 'medley')),
    result_status TEXT NOT NULL CHECK (result_status IN ('time', 'disqualified')),
    time_centiseconds INTEGER,
    disqualification_code TEXT,
    points INTEGER CHECK (points IS NULL OR points >= 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (
        (result_status = 'time' AND time_centiseconds IS NOT NULL AND time_centiseconds > 0 AND disqualification_code IS NULL)
        OR
        (result_status = 'disqualified' AND time_centiseconds IS NULL AND disqualification_code IS NOT NULL AND length(trim(disqualification_code)) > 0)
    ),
    CHECK (
        (is_training = 1 AND meet_id IS NULL AND points IS NULL)
        OR
        (is_training = 0 AND meet_id IS NOT NULL)
    )
);

CREATE INDEX idx_results_profile_date ON results(profile_id, event_date DESC);
CREATE INDEX idx_results_meet ON results(meet_id);
