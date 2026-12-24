/** Keep a replacement link request independent from the active task watcher. */
export function createTaskOpenControllers() {
  let request: AbortController | undefined;
  let recovery: AbortController | undefined;

  return {
    nextRequest() {
      request?.abort();
      request = new AbortController();
      return request.signal;
    },
    startRecovery() {
      recovery?.abort();
      recovery = new AbortController();
      return recovery;
    },
    dispose() {
      request?.abort();
      recovery?.abort();
    },
  };
}
