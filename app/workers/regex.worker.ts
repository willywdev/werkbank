import { handleRegexRequest, type RegexRequest } from '../utils/regex'

// Runs untrusted patterns off the main thread. The page terminates this
// worker if matching takes too long (catastrophic backtracking).
self.onmessage = (event: MessageEvent<RegexRequest>) => {
  self.postMessage(handleRegexRequest(event.data))
}
