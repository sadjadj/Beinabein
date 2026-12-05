import { todayGregorian } from '@/lib/jalali';

// Submissions from before calls existed have no call_id: they belong to the first call.
export const FIRST_CALL_ID = 'club-owner';
export const callIdOf = (application) => application.call_id || FIRST_CALL_ID;

// Open until closed by hand or its deadline (a Tehran date) has passed. Same rule as the API.
export const isCallOpen = (call) => call.is_open !== false && (!call.deadline || call.deadline >= todayGregorian());
