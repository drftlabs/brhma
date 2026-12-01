/** Supabase returns at most 1000 rows per request, so read in pages. Capped to protect the server. */
export async function fetchAll(makeQuery, max = 50000) {
  const rows = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await makeQuery().range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return { rows, capped: false };
  }
  return { rows, capped: true };
}
