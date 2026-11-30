/** Default read-only dry run. Does not apply or mark the broad 0004 migration. */
import {ensureTableStorage} from './lib/ensure-table-storage.mjs';
await ensureTableStorage({table:'festival_reminders',columns:['id','user_id','festival_id','remind_at','timezone','delivery_state','note','created_at','updated_at'],indexes:['festival_reminders_user_festival_uidx'],sqlFile:new URL('../apps/backend/src/scripts/sql/ensure-festival-reminders.sql',import.meta.url),scope:'Only festival_reminders and its owner/festival unique index. Existing data unchanged; broad 0004 remains unapplied.'});
