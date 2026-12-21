// Compiled boundary. No tenant credentials, generated package or live session.
import { createClient } from "@osdk/client";
import { createPublicOauthClient } from "@osdk/oauth";
import type { Provider, Snapshot, Row } from "./provider";
export async function connect(
  url: string,
  ontologyRid: string,
  clientId: string,
  redirectUrl: string,
) {
  const auth = createPublicOauthClient(clientId, url, redirectUrl);
  if (!auth.getTokenOrUndefined()) await auth.signIn();
  return createClient(url, ontologyRid, auth);
}

export type Evidence = { recordId: string; sourceVersion: string; row: Row };
type Port = {
  page: (
    token?: string,
  ) => Promise<{ data: Evidence[]; nextPageToken?: string | null }>;
  review: (input: {
    recordId: string;
    expectedVersion: string;
    reviewed: boolean;
  }) => Promise<void>;
  // Fetch run metadata for this same published school/term version.
  metadata: () => Promise<Omit<Snapshot, "rows">>;
};
export function foundryProvider(port: Port): Provider {
  const evidence = new WeakMap<Row, Evidence>();
  async function load() {
    const rows: Row[] = [];
    const ids = new Set<string>(),
      seen = new Set<string>();
    let token: string | undefined;
    do {
      const page = await port.page(token);
      for (const item of page.data) {
        if (
          !item.recordId ||
          !item.sourceVersion ||
          ids.has(item.row.studentId)
        )
          throw Error("Ambiguous enrollment evidence");
        ids.add(item.row.studentId);
        rows.push(item.row);
        evidence.set(item.row, item);
      }
      token = page.nextPageToken ?? undefined;
      if (token && seen.has(token)) throw Error("Pagination stalled");
      if (token) seen.add(token);
    } while (token);
    if (!rows.length) throw Error("No accessible enrollments for this term.");
    return { ...(await port.metadata()), rows };
  }
  return {
    load,
    sync: async (_s, outage) => {
      if (outage) throw Error("Simulation unavailable");
      return load();
    },
    async review(s, r) {
      const ref = evidence.get(r);
      if (!ref || !s.rows.includes(r) || !r.issues.length)
        throw Error("Refresh the enrollment record");
      await port.review({
        recordId: ref.recordId,
        expectedVersion: ref.sourceVersion,
        reviewed: !r.reviewed,
      });
      return load();
    },
    async reset() {
      throw Error("Reset unavailable");
    },
  };
}
