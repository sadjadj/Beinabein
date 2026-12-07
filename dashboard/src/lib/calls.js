import { todayGregorian } from '@/lib/jalali';

// Submissions from before calls existed have no call_id: they belong to the first call.
export const FIRST_CALL_ID = 'club-owner';
export const callIdOf = (application) => application.call_id || FIRST_CALL_ID;

// Open until closed by hand or its deadline (a Tehran date) has passed. Same rule as the API.
export const isCallOpen = (call) => call.is_open !== false && (!call.deadline || call.deadline >= todayGregorian());

// Calls whose form asks different questions from the first one: the answers the
// detail popup shows, in form order (keys from client/.../steps/CallTwoForms.jsx).
// The first call keeps its own layout in ApplicationsPage.
export const CALL_FIELDS = {
  'club-owner-2': [
    ['age', 'سن'],
    ['telegram_id', 'آیدی تلگرام'],
    ['job', 'شغل یا پروژه‌ای که در حال حاضر مشغول به آن هستید'],
    ['why_gathering', 'چرا به نظرتان در این دوره و زمانه «جمع» لازم است؟'],
    ['topics', 'حول چه موضوع یا دغدغه‌ای می‌توانید در بینابین انجمن بسازید؟'],
    ['club_format', 'نحوه برگزاری انجمن'],
    ['topic_capacity', 'چرا فکر می‌کنید این موضوع ظرفیت شکل دادن به یک انجمن را دارد؟'],
    ['leading_experience', 'تجربه راهبری یک جمع'],
    ['courses', 'دوره‌هایی که در این باره شرکت کرده‌اند'],
  ],
};
