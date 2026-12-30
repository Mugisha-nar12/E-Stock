/** Builds the address of a list. Leaves out empty filters and the first page. */
export function toSearchParams({
  page = 1,
  ...filters
}: { page?: number } & Record<string, string | number | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value) {
      params.set(name, String(value));
    }
  }
  if (page > 1) {
    params.set('page', String(page));
  }
  return params;
}
