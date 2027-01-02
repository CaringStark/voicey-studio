import type { BlockTemplateSeed } from '../../stores/useWorkspaceStore';

export interface StarterTemplate {
  id: string;
  name: string;
  summary: string;
  engineBadge: string;
  blocks: BlockTemplateSeed[];
}

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    id: 'podcast_banter',
    name: 'Podcast Banter',
    summary: 'Two speakers with natural laughs and pacing',
    engineBadge: '2 Speakers',
    blocks: [
      {
        speakerLabel: 'Host',
        engine: 'gemini_38_flash',
        speakerId: 'Kore',
        voiceName: 'Kore',
        styleInstruction: 'Warm, lively podcast host',
        text: 'Welcome back everyone! [short pause] Before we jump into today’s story, tell me you actually slept last night.',
      },
      {
        speakerLabel: 'Guest',
        engine: 'gemini_38_flash',
        speakerId: 'Puck',
        voiceName: 'Puck',
        styleInstruction: 'Playful, candid guest',
        text: '[laugh] Honestly? Maybe three hours. [sigh] Once the demo finally worked at midnight, my brain refused to turn off.',
      },
    ],
  },
  {
    id: 'dramatic_monologue',
    name: 'Dramatic Monologue',
    summary: 'Tense storytelling with timed pauses',
    engineBadge: 'Dramatic',
    blocks: [
      {
        speakerLabel: 'Narrator',
        engine: 'minimax_28_turbo',
        speakerId: 'English_expressive_narrator',
        voiceName: 'Expressive Narrator',
        emotion: 'fearful',
        text: 'The hallway was dead silent. [pause 0.5s] I reached for the brass handle [sigh] and felt something cold press back from the other side.',
      },
    ],
  },
  {
    id: 'social_short',
    name: 'Social Reel Hook',
    summary: 'Conversational hook with native chuckle',
    engineBadge: 'Short Video',
    blocks: [
      {
        speakerLabel: 'Creator',
        engine: 'chatterbox_turbo',
        speakerId: 'Andy',
        voiceName: 'Andy',
        text: 'Okay, stop scrolling for five seconds. [chuckle] Nobody talks about this shortcut, and it literally saved me hours every week.',
      },
    ],
  },
  {
    id: 'cinematic_ad',
    name: 'Cinematic Ad Spot',
    summary: 'Deep broadcast punch with low pitch',
    engineBadge: 'Promo',
    blocks: [
      {
        speakerLabel: 'Announcer',
        engine: 'chatterbox_pro',
        speakerId: 'Cliff',
        voiceName: 'Cliff',
        exaggeration: 0.7,
        pitch: 'low',
        text: 'Built for the nights you refuse to compromise. [short pause] Pure studio presence, ready the moment you hit record.',
      },
    ],
  },
  {
    id: 'late_night_whisper',
    name: 'Late-Night Whisper',
    summary: 'Intimate whispered suspense take',
    engineBadge: 'Whisper',
    blocks: [
      {
        speakerLabel: 'Whisper',
        engine: 'chatterbox_pro',
        speakerId: 'William (Whispering)',
        voiceName: 'William (Whispering)',
        exaggeration: 0.55,
        pitch: 'medium',
        text: 'Keep your voice down. [short pause] If they realize we are already inside, we will not get a second chance.',
      },
    ],
  },
  {
    id: 'warm_explainer',
    name: 'Warm Explainer',
    summary: 'Clean narration for tutorials & docs',
    engineBadge: 'Explainer',
    blocks: [
      {
        speakerLabel: 'Narrator',
        engine: 'qwen3_tts',
        speakerId: 'Serena',
        voiceName: 'Serena',
        styleInstruction: 'Warm, calm documentary narrator',
        text: 'Every voice carries rhythm, breath, and intent. [short pause] With clear phrasing and gentle pacing, even complex ideas feel effortless to follow.',
      },
    ],
  },
];
