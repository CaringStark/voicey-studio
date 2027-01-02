import { DEFAULT_VERIFIED_SIGNUP_BONUS } from '../../../shared';

export const SITE_URL = 'https://heyvoicey.com';
export const SITE_NAME = 'Voicey';
export const SITE_SUPPORT_EMAIL = 'support@heyvoicey.com';
export const SITE_OG_IMAGE = `${SITE_URL}/og-card.png`;
export const SITE_LOGO_URL = `${SITE_URL}/pwa-512x512.png`;

export const SITE_DEFAULT_TITLE = 'Voicey — AI Voice Cloning & Text-to-Speech Studio';
export const SITE_DEFAULT_DESCRIPTION = `Clone any authorized voice from a 3-second clip, direct emotion with natural language, and synthesize studio speech across 10 languages. ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits.`;

export interface FaqItem {
  question: string;
  answer: string;
}

export const LANDING_FAQS: readonly FaqItem[] = [
  {
    question: 'What is Voicey?',
    answer:
      'Voicey is a neural audio studio that turns text into natural speech using preset speakers, prompt-designed voices, or clones of your own authorized voice clips. It runs in the browser at heyvoicey.com and as a Windows desktop app with local GPU acceleration.',
  },
  {
    question: 'How does voice cloning work?',
    answer:
      'Upload or record 3–30 seconds of clear, authorized speech. Voicey optionally aligns the transcript with Whisper auto-transcription and creates a private voice profile you can reuse in every synthesis job.',
  },
  {
    question: 'Which languages does Voicey support?',
    answer:
      'Voicey supports 10+ to 130+ languages depending on the voice you choose — including English, Nigerian & African languages, French, Spanish, German, Arabic, Hindi, Mandarin, Japanese, Korean, Portuguese, Italian, and Russian.',
  },
  {
    question: 'How much does Voicey cost?',
    answer:
      'Choose a prepaid plan or pay as you go. Creator is 100,000 credits/month for ₦7,500 ($6) monthly or ₦19,000 ($15) for 3 months (save 15%). Pro Studio is 350,000 credits/month for ₦22,000 ($18) monthly or ₦56,000 ($46) for 3 months. Need a one-off boost? Starter Top-Up is 35,000 credits for ₦3,500 ($3) and Boost Top-Up is 100,000 credits for ₦10,000 ($8).',
  },
  {
    question: 'Is there a free trial?',
    answer: `Yes. New accounts receive ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits after verifying their email address — enough to test preset voices, voice design, and voice cloning before buying.`,
  },
  {
    question: 'Do credits expire?',
    answer:
      'Top-Up credits, verified signup bonuses, and promo vouchers never expire. Plan credits are spent first and roll over up to 2× your monthly cap when you renew before expiry.',
  },
  {
    question: 'What audio formats can I export?',
    answer:
      'Voicey exports 24 kHz studio audio as WAV, MP3, or FLAC directly from the browser or desktop app.',
  },
  {
    question: 'What happens if a synthesis job fails?',
    answer:
      'Reserved characters are refunded automatically to your balance whenever a cloud job fails because of an inference or network error.',
  },
  {
    question: 'Can I use Voicey offline?',
    answer:
      'Yes. Voicey Desktop runs locally on Windows with CUDA GPU acceleration and does not require a cloud account or character credits in Local GPU mode.',
  },
  {
    question: 'Is voice cloning legal?',
    answer:
      'Only clone voices you own or have explicit written permission to use. Voicey prohibits impersonation, fraud, non-consensual likeness cloning, and harassment, and violating accounts are terminated.',
  },
  {
    question: 'Which payment methods are supported?',
    answer:
      'Checkout runs through Squad (Nigerian cards, bank transfer, USSD), Bachs.io (global cards, bank transfer, stablecoins), and NexaPay bank transfer.',
  },
  {
    question: 'What is the maximum script length per job?',
    answer:
      'Cloud synthesis supports up to 2,500 characters per job, and you can add natural-language direction for pacing and emotion.',
  },
];
