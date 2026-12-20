// Proposed only. Requires generated tenant-specific types and OAuth configuration.
// No live Foundry access was used. See ARCHITECTURE.md for the full migration plan.
import { createClient } from "@osdk/client";
import { createPublicOauthClient } from "@osdk/oauth";
import { EnrollmentRecord, setReviewStatus } from "@school/sdk";

export async function connect(
  url: string,
  ontologyRid: string,
  clientId: string,
) {
  const auth = createPublicOauthClient(clientId, url, location.origin + "/");
  await auth.signIn();
  const client = createClient(url, ontologyRid, auth);
  return {
    records: () => client(EnrollmentRecord).asyncIter(),
    review: (studentId: string, reviewed: boolean, expectedVersion: string) =>
      client(setReviewStatus).applyAction({
        studentId,
        reviewed,
        expectedVersion,
      }),
  };
}
