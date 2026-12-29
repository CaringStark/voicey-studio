import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const distDir = resolve(root, 'dist');

const OG_IMAGE = 'https://heyvoicey.com/og-card.png';
const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is Voicey?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Voicey is a neural audio studio that turns text into natural speech using preset speakers, prompt-designed voices, or clones of your own authorized voice clips. It runs in the browser at heyvoicey.com and as a Windows desktop app with local GPU acceleration.',
      },
    },
    {
      '@type': 'Question',
      name: 'How does voice cloning work?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Upload or record 3–30 seconds of clear, authorized speech. Voicey optionally aligns the transcript with Whisper auto-transcription and creates a private voice profile you can reuse in every synthesis job.',
      },
    },
    {
      '@type': 'Question',
      name: 'Which languages does Voicey support?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Voicey synthesizes speech in 10 languages: English, Chinese (Mandarin), Japanese, Korean, German, French, Spanish, Russian, Portuguese, and Italian.',
      },
    },
    {
      '@type': 'Question',
      name: 'How much does Voicey cost?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Voicey uses prepaid character packs instead of subscriptions, where 1 credit equals 1 character. Starter is 25,000 credits for ₦2,500 ($2.00), Creator is 100,000 credits for ₦7,500 ($5.50), and Agency is 350,000 credits for ₦25,000 ($19.99). Purchased credits never expire.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free trial?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. New accounts receive 2,500 free starter credits after verifying their email address — enough to test preset speakers, voice design, and voice cloning before buying a pack.',
      },
    },
    {
      '@type': 'Question',
      name: 'Do credits expire?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. Credit packs are one-time purchases, and purchased characters stay in your balance until you use them.',
      },
    },
    {
      '@type': 'Question',
      name: 'What audio formats can I export?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Voicey exports 24 kHz studio audio as WAV, MP3, or FLAC directly from the browser or desktop app.',
      },
    },
    {
      '@type': 'Question',
      name: 'What happens if a synthesis job fails?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Reserved characters are refunded automatically to your balance whenever a cloud job fails because of an inference or network error.',
      },
    },
    {
      '@type': 'Question',
      name: 'Can I use Voicey offline?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. Voicey Desktop runs locally on Windows with CUDA GPU acceleration and does not require a cloud account or character credits in Local GPU mode.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is voice cloning legal?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Only clone voices you own or have explicit written permission to use. Voicey prohibits impersonation, fraud, non-consensual likeness cloning, and harassment, and violating accounts are terminated.',
      },
    },
    {
      '@type': 'Question',
      name: 'Which payment methods are supported?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Checkout runs through Squad (Nigerian cards, bank transfer, USSD), Bachs.io (global cards, bank transfer, stablecoins), and NexaPay bank transfer.',
      },
    },
    {
      '@type': 'Question',
      name: 'What is the maximum script length per job?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Cloud synthesis supports up to 2,500 characters per job, and you can add natural-language direction for pacing and emotion.',
      },
    },
  ],
};

const OG_IMAGE_META = `    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Voicey — Neural Audio Studio" />`;
const TWITTER_IMAGE_META = `    <meta name="twitter:image" content="${OG_IMAGE}" />
    <meta name="twitter:image:alt" content="Voicey — Neural Audio Studio" />`;

// Inject OG image dimensions/alt once into the base index.html (it has only the URL tag).
function injectImageMeta(indexHtml) {
  let html = indexHtml;
  if (!html.includes('og:image:width')) {
    html = html.replace(
      /(\s*<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>)/,
      `$1\n${OG_IMAGE_META}`
    );
  }
  if (!html.includes('twitter:image:alt')) {
    html = html.replace(
      /(\s*<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>)/,
      `$1\n${TWITTER_IMAGE_META}`
    );
  }
  return html;
}

function buildRouteHtml(indexHtml, route) {
  let html = indexHtml;

  const title = route.title;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${route.description}$2`
  );
  html = html.replace(
    /(<meta\s+property="og:title"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${title}$2`
  );
  html = html.replace(
    /(<meta\s+property="og:description"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${route.description}$2`
  );
  html = html.replace(
    /(<meta\s+name="twitter:title"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${title}$2`
  );
  html = html.replace(
    /(<meta\s+name="twitter:description"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${route.description}$2`
  );
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[\s\S]*?("\s*\/?>)/,
    `$1${route.url}$2`
  );
  html = html.replace(
    /(<meta\s+property="og:url"\s+content=")[\s\S]*?("\s*\/?>)/,
    `$1${route.url}$2`
  );

  if (route.noindex) {
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
      '<meta name="robots" content="noindex, nofollow" />'
    );
    html = html.replace(/\s*<link\s+rel="canonical"[^>]*>/, '');
    html = html.replace(/\s*<meta\s+property="og:url"[^>]*>/, '');
  }

  if (route.faqJsonLd && !html.includes('"@type":"FAQPage"')) {
    const faqTag = `    <script type="application/ld+json" data-voicey-faq="prerender">${JSON.stringify(FAQ_JSON_LD)}</script>\n  </head>`;
    html = html.replace('  </head>', faqTag);
  }

  return html;
}

const ROUTES = [
  {
    path: '/',
    file: 'index.html',
    url: 'https://heyvoicey.com/',
    title: 'Voicey — AI Voice Cloning & Text-to-Speech Studio',
    description:
      'Clone any authorized voice from a 3-second clip, direct emotion with natural language, and synthesize studio speech across 10 languages. 2,500 free starter credits.',
    faqJsonLd: true,
  },
  {
    path: '/terms',
    file: 'terms.html',
    url: 'https://heyvoicey.com/terms',
    title: 'Terms of Service — Voicey',
    description:
      'Voicey Terms of Service: acceptable use, explicit speaker consent for voice cloning, cloud vs local desktop usage, and starter credit rules.',
  },
  {
    path: '/privacy',
    file: 'privacy.html',
    url: 'https://heyvoicey.com/privacy',
    title: 'Privacy Policy — Voicey',
    description:
      'How Voicey stores account records, secures private reference audio and generated files in Cloudflare R2, and which third-party processors are used.',
  },
  {
    path: '/refunds',
    file: 'refunds.html',
    url: 'https://heyvoicey.com/refunds',
    title: 'Refund Policy — Voicey',
    description:
      'Voicey refund policy: prepaid credits never expire, failed cloud jobs refund characters automatically, and how to resolve billing disputes.',
  },
  {
    path: '/login',
    file: 'login.html',
    url: 'https://heyvoicey.com/login',
    title: 'Sign in — Voicey',
    description: 'Sign in to your Voicey studio account to clone voices, synthesize speech, and export audio.',
    noindex: true,
  },
  {
    path: '/signup',
    file: 'signup.html',
    url: 'https://heyvoicey.com/signup',
    title: 'Create a free Voicey account',
    description:
      'Create a Voicey account and get 2,500 free starter credits after email verification. Voice cloning, voice design, and 10-language text-to-speech.',
    noindex: true,
  },
];

function main() {
  const rawIndex = readFileSync(resolve(distDir, 'index.html'), 'utf8');
  let indexHtml = injectImageMeta(rawIndex);
  if (!indexHtml.includes('"@type":"FAQPage"')) {
    const faqTag = `    <script type="application/ld+json" data-voicey-faq="prerender">${JSON.stringify(FAQ_JSON_LD)}</script>\n  </head>`;
    indexHtml = indexHtml.replace('  </head>', faqTag);
  }
  if (indexHtml !== rawIndex) {
    writeFileSync(resolve(distDir, 'index.html'), indexHtml, 'utf8');
  }
  for (const route of ROUTES) {
    if (route.path === '/') continue;
    const out = resolve(distDir, route.file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, buildRouteHtml(indexHtml, route), 'utf8');
    console.log(`prerendered ${route.path} -> ${route.file}`);
  }
}

main();
