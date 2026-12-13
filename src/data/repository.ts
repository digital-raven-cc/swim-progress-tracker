import { getDatabase } from "./database";
import type { ResultStatus, Stroke } from "../domain/swimming";

export type Profile = {
  id: string;
  name: string;
  school: string | null;
  className: string | null;
  birthDate: string | null;
  createdAt: string;
};

export type Meet = {
  id: string;
  eventDate: string;
  location: string;
  name: string | null;
};

export type ResultRecord = {
  id: string;
  profileId: string;
  profileName: string;
  meetId: string | null;
  meetName: string | null;
  meetLocation: string | null;
  eventDate: string;
  isTraining: boolean;
  distanceMeters: number;
  stroke: Stroke;
  resultStatus: ResultStatus;
  timeCentiseconds: number | null;
  disqualificationCode: string | null;
  points: number | null;
};

export type ProfileInput = Omit<Profile, "id" | "createdAt">;

export type MeetInput = Omit<Meet, "id">;

export type ResultInput = {
  profileId: string;
  isTraining: boolean;
  meetId: string | null;
  eventDate: string;
  distanceMeters: number;
  stroke: Stroke;
  resultStatus: ResultStatus;
  timeCentiseconds: number | null;
  disqualificationCode: string | null;
  points: number | null;
};

function createId(): string {
  return crypto.randomUUID();
}

export async function listProfiles(): Promise<Profile[]> {
  const database = await getDatabase();
  return database.select<Profile[]>(
    `SELECT id, name, school, class_name AS className,
            birth_date AS birthDate, created_at AS createdAt
     FROM profiles
     ORDER BY name COLLATE NOCASE`,
  );
}

export async function saveProfile(
  profile: ProfileInput,
  id?: string,
): Promise<void> {
  const database = await getDatabase();

  if (id) {
    await database.execute(
      `UPDATE profiles
       SET name = ?, school = ?, class_name = ?, birth_date = ?
       WHERE id = ?`,
      [profile.name.trim(), profile.school, profile.className, profile.birthDate, id],
    );
    return;
  }

  await database.execute(
    `INSERT INTO profiles (id, name, school, class_name, birth_date)
     VALUES (?, ?, ?, ?, ?)`,
    [
      createId(),
      profile.name.trim(),
      profile.school,
      profile.className,
      profile.birthDate,
    ],
  );
}

export async function removeProfile(id: string): Promise<void> {
  const database = await getDatabase();
  await database.execute("DELETE FROM profiles WHERE id = ?", [id]);
}

export async function listMeets(): Promise<Meet[]> {
  const database = await getDatabase();
  return database.select<Meet[]>(
    `SELECT id, event_date AS eventDate, location, name
     FROM meets
     ORDER BY event_date DESC, location COLLATE NOCASE`,
  );
}

export async function saveMeet(meet: MeetInput): Promise<void> {
  const database = await getDatabase();
  await database.execute(
    `INSERT INTO meets (id, event_date, location, name)
     VALUES (?, ?, ?, ?)`,
    [createId(), meet.eventDate, meet.location.trim(), meet.name?.trim() || null],
  );
}

export async function listResults(): Promise<ResultRecord[]> {
  const database = await getDatabase();
  const rows = await database.select<
    Array<Omit<ResultRecord, "isTraining"> & { isTraining: number }>
  >(
    `SELECT r.id, r.profile_id AS profileId, p.name AS profileName,
            r.meet_id AS meetId, m.name AS meetName, m.location AS meetLocation,
            CASE WHEN r.is_training = 1 THEN r.event_date ELSE m.event_date END AS eventDate,
            r.is_training AS isTraining, r.distance_m AS distanceMeters,
            r.stroke, r.result_status AS resultStatus,
            r.time_centiseconds AS timeCentiseconds,
            r.disqualification_code AS disqualificationCode, r.points
     FROM results r
     JOIN profiles p ON p.id = r.profile_id
     LEFT JOIN meets m ON m.id = r.meet_id
     ORDER BY eventDate DESC, r.created_at DESC`,
  );

  return rows.map((row) => ({ ...row, isTraining: row.isTraining === 1 }));
}

export async function saveResult(result: ResultInput): Promise<void> {
  const database = await getDatabase();
  await database.execute(
    `INSERT INTO results (
       id, profile_id, meet_id, event_date, is_training, distance_m, stroke,
       result_status, time_centiseconds, disqualification_code, points
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      createId(),
      result.profileId,
      result.meetId,
      result.eventDate,
      result.isTraining ? 1 : 0,
      result.distanceMeters,
      result.stroke,
      result.resultStatus,
      result.timeCentiseconds,
      result.disqualificationCode,
      result.points,
    ],
  );
}

export async function removeResult(id: string): Promise<void> {
  const database = await getDatabase();
  await database.execute("DELETE FROM results WHERE id = ?", [id]);
}
