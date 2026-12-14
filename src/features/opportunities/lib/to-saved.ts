import type { Opportunity } from '@/shared/types/domain';

/** Only the fields the saved list needs cross from the server to the browser. */
export const toSaved = ({ id, title, type, deadline, deadlineStatus }: Opportunity) => ({
  id,
  title,
  type,
  deadline,
  deadlineStatus,
});
