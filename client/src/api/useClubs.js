import { useEffect, useState } from 'react';
import { api } from '@/api/client';

// The site's clubs from the API (built from the dashboard, see api/src/clubs.js).
// One request per page load, shared by every page that asks.
let pending = null;
const load = () => (pending ||= api.listClubs().catch((e) => { pending = null; throw e; }));

// null while loading, [] if it failed or there are none.
export function useClubs() {
  const [clubs, setClubs] = useState(null);
  useEffect(() => { load().then(setClubs, () => setClubs([])); }, []);
  return clubs;
}
