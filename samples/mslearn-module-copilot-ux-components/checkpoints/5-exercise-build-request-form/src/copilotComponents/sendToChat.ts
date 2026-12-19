import { createCopilotTextContent, type ISPCopilotBridge } from '@microsoft/sp-copilot-component';

// Tell Copilot what the user just did in the component.
//
// 1. updateModelContextAsync() quietly gives the model the facts (a short
//    sentence plus a small JSON object) for its next turn.
// 2. sendFollowUpMessageAsync() posts a message for the user, so the agent
//    confirms the action in its own words.
//
// Only call this after an explicit user action, never on render. Keep the
// payload tiny: the host limits model context to 10 KB.
//
// Returns false if the host rejected either call, so the UI can say so.
export async function sendToChat(
  bridge: ISPCopilotBridge,
  sentence: string,
  data: object,
  followUpMessage: string
): Promise<boolean> {
  try {
    await bridge.updateModelContextAsync({
      content: [createCopilotTextContent(`${sentence} ${JSON.stringify(data)}`)]
    });
    const result = await bridge.sendFollowUpMessageAsync([createCopilotTextContent(followUpMessage)]);
    return !result.isError;
  } catch {
    return false;
  }
}
