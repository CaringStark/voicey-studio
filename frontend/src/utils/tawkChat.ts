export const VOICEY_OPEN_CHAT_EVENT = 'voicey:open-chat';

export function openVoiceyChat(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(VOICEY_OPEN_CHAT_EVENT));
}
