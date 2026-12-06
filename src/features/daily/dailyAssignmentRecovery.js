// Retained Home session only. A timeout, missing row or unmarked error cannot
// reopen the write path: the settled server response must prove no assignment.
export function createDailyAssignmentRecovery(verifiedContext = null) {
  let scope = { context: verifiedContext, sent: verifiedContext !== null, autoRecoveryUsed: false };
  return {
    hasSeen: context => scope.context === context,
    begin(context) {
      if (scope.context !== context) scope = { context, sent: false, autoRecoveryUsed: false };
      const readExisting = scope.sent;
      scope.sent = true; // Reserve before transport; local cancellation cannot cancel the remote write.
      return { scope, readExisting };
    },
    release(attempt, error) {
      if (!attempt || attempt.scope !== scope || attempt.readExisting || error.assignmentNotAttempted !== true) return false;
      scope.sent = false;
      if (scope.autoRecoveryUsed) return false;
      scope.autoRecoveryUsed = true;
      return true;
    },
  };
}