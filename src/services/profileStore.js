import db from './db.js';

const upsertStmt = db.prepare(`
  INSERT INTO profiles (user_id, skin_profile, avoid_list)
  VALUES (?, ?, ?)
  ON CONFLICT(user_id) DO UPDATE SET
    skin_profile = excluded.skin_profile,
    avoid_list = excluded.avoid_list,
    created_at = datetime('now')
`);

const getStmt = db.prepare('SELECT skin_profile, avoid_list, created_at FROM profiles WHERE user_id = ?');
const hasStmt = db.prepare('SELECT 1 FROM profiles WHERE user_id = ?');

export function saveProfile(userId, skinProfile) {
  const avoidList = [];
  for (const v of skinProfile.vulnerabilities) {
    for (const trigger of v.knownTriggers) {
      if (!avoidList.includes(trigger)) avoidList.push(trigger);
    }
  }

  upsertStmt.run(userId, JSON.stringify(skinProfile), JSON.stringify(avoidList));
  return { userId, avoidList };
}

export function getProfile(userId) {
  const row = getStmt.get(userId);
  if (!row) return null;
  return {
    skinProfile: JSON.parse(row.skin_profile),
    avoidList: JSON.parse(row.avoid_list),
    createdAt: row.created_at,
  };
}

export function hasProfile(userId) {
  return !!hasStmt.get(userId);
}
