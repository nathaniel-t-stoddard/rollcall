// PROPOSED. Excluded from tsc until a tenant generates @school/sdk.
// Names, links, nullability and Action parameters must match Developer Console.
import { EnrollmentRecord, Student, setReviewStatus } from "@school/sdk";
import type { Osdk } from "@osdk/client";
import { connect, foundryProvider, type Evidence } from "./foundry";
import type { Snapshot } from "./provider";

export async function tenant(
  config: {
    url: string;
    ontologyRid: string;
    clientId: string;
    redirectUrl: string;
    schoolId: string;
    term: string;
  },
  map: (record: Osdk.Instance<EnrollmentRecord>) => Evidence,
  metadata: () => Promise<Omit<Snapshot, "rows">>,
) {
  const client = await connect(
    config.url,
    config.ontologyRid,
    config.clientId,
    config.redirectUrl,
  );
  const records = client(EnrollmentRecord).where({
    schoolId: { $eq: config.schoolId },
    term: { $eq: config.term },
  });
  return {
    provider: foundryProvider({
      async page(token) {
        const result = await records.fetchPage({
          $pageSize: 50,
          ...(token ? { $nextPageToken: token } : {}),
        });
        return {
          data: result.data.map(map),
          nextPageToken: result.nextPageToken,
        };
      },
      metadata,
      async review(input) {
        await client(setReviewStatus).applyAction(input);
      },
    }),
    async contracts(studentKey: string, token?: string) {
      const student: Osdk.Instance<Student> =
        await client(Student).fetchOne(studentKey);
      return student.$link.contracts.fetchPage({
        $pageSize: 25,
        ...(token ? { $nextPageToken: token } : {}),
      });
    },
  };
}
