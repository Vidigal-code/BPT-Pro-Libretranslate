import { handleRequest } from './message-handler';

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  void handleRequest(message).then(sendResponse);
  return true;
});
