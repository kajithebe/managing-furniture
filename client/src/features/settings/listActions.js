// Shared look of the row actions on the Categories tab (A1): Edit, Archive and Restore are
// brand text buttons, like the row actions on M2 and M4.
export const linkButton =
  'font-semibold text-brand disabled:cursor-not-allowed disabled:text-muted ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// "Used by 214 items" (A1, the reason Archive is disabled).
export function usedByText(count) {
  return count === 1 ? 'Used by 1 item' : `Used by ${count} items`;
}
