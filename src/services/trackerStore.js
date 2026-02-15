import db from './db.js';

const insertStmt = db.prepare(`
  INSERT INTO scans (user_id, overall_score, skin_age, concerns, strengths)
  VALUES (?, ?, ?, ?, ?)
`);

const historyStmt = db.prepare(`
  SELECT overall_score, skin_age, concerns, strengths, created_at
  FROM scans WHERE user_id = ? ORDER BY created_at ASC
`);

export function recordScan(userId, skinProfile) {
  const entry = {
    overallScore: skinProfile.overallScore,
    skinAge: skinProfile.skinAge,
    concerns: skinProfile.vulnerabilities.map(v => ({
      type: v.type, label: v.label, score: v.uiScore, severity: v.severity,
    })),
    strengths: skinProfile.strengths.map(s => ({
      type: s.type, label: s.label, score: s.uiScore,
    })),
  };

  insertStmt.run(
    userId,
    entry.overallScore,
    entry.skinAge,
    JSON.stringify(entry.concerns),
    JSON.stringify(entry.strengths),
  );

  return { ...entry, timestamp: new Date().toISOString() };
}

export function getHistory(userId) {
  const rows = historyStmt.all(userId);
  return rows.map((row, i) => {
    const entry = {
      overallScore: row.overall_score,
      skinAge: row.skin_age,
      concerns: JSON.parse(row.concerns),
      strengths: JSON.parse(row.strengths),
      timestamp: row.created_at,
    };
    const prev = i > 0 ? rows[i - 1] : null;
    entry.delta = prev ? +(entry.overallScore - prev.overall_score).toFixed(1) : 0;
    return entry;
  });
}
