import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { DEFAULT_VERIFIED_SIGNUP_BONUS } from '../../../../shared';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { useSeo } from '../../hooks/useSeo';

interface WebLegalPageProps {
  doc: 'terms' | 'privacy' | 'refunds';
}

interface LegalSection {
  heading: string;
  body: string;
}

const LEGAL_DOCS: Record<
  WebLegalPageProps['doc'],
  { title: string; updated: string; summary: string; sections: LegalSection[] }
> = {
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: December 2026',
    summary: 'Acceptable use, explicit voice consent obligations, and prepaid studio access.',
    sections: [
      {
        heading: '1. Explicit Speaker Consent & Lawful Use',
        body: 'You represent and warrant that you own or hold explicit written permission from any living or identifiable speaker whose voice recording you upload or clone. Impersonation, fraud, deceptive robocalls, non-consensual likeness cloning, and unlawful harassment are strictly prohibited and result in immediate account termination.',
      },
      {
        heading: '2. Cloud vs Local Desktop Usage',
        body: 'Voicey Cloud Web runs speech synthesis through managed cloud infrastructure metered by prepaid character packs. The optional Voicey Desktop application runs locally on compatible hardware without cloud accounts or character credits.',
      },
      {
        heading: '3. Starter Credits & Account Integrity',
        body: `New accounts receive ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} starter synthesis credits (1 credit = 1 character) once email ownership is verified. Disposable addresses, automated multi-account farming, and abuse lead to suspension of starter balances and service access.`,
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    summary: 'How Voicey collects, secures, and processes account records and voice audio.',
    sections: [
      {
        heading: '1. Account Data We Store',
        body: 'We store your normalized email address, salted PBKDF2-SHA256 password digest, verification status, character ledger history, and active refresh session hashes inside Cloudflare D1. Payment card details are never stored on Voicey servers.',
      },
      {
        heading: '2. Private Audio & Transcript Handling',
        body: 'Uploaded reference voice samples and generated WAV audio files are stored inside private Cloudflare R2 object buckets accessible only through short-lived cryptographically signed URLs during active synthesis or transcription requests.',
      },
      {
        heading: '3. Third-Party Processors',
        body: 'Voicey uses Cloudflare (Workers, D1, R2, Turnstile), Resend (transactional verification and password-reset emails), Replicate (managed Qwen3-TTS synthesis and Whisper transcription), and authorized checkout gateways (Squad, Bachs.io, NexaPay) when purchasing top-up packs.',
      },
    ],
  },
  refunds: {
    title: 'Refund Policy',
    updated: 'Last updated: December 2026',
    summary: 'Prepaid credit pack delivery, failed job protection, and billing support.',
    sections: [
      {
        heading: '1. Prepaid Credits Never Expire',
        body: 'Character packs are one-time digital purchases rather than recurring subscriptions. Purchased characters remain available in your account indefinitely until used.',
      },
      {
        heading: '2. Automatic Credit Refunds on Failed Jobs',
        body: 'If any cloud synthesis request fails due to an inference or network error, reserved characters for that job are automatically refunded back to your balance ledger.',
      },
      {
        heading: '3. Purchase Disputes & Support',
        body: 'Duplicate charges or unfulfilled paid checkouts are resolved promptly. Unused prepaid character packs purchased within 7 days may also be reviewed for refund by contacting support@heyvoicey.com with your payment reference.',
      },
    ],
  },
};

const LEGAL_SEO: Record<
  WebLegalPageProps['doc'],
  { title: string; description: string; path: string }
> = {
  terms: {
    title: 'Terms of Service — Voicey',
    description:
      'Voicey Terms of Service: acceptable use, explicit speaker consent for voice cloning, cloud vs local desktop usage, and starter credit rules.',
    path: '/terms',
  },
  privacy: {
    title: 'Privacy Policy — Voicey',
    description:
      'How Voicey stores account records, secures private reference audio and generated files in Cloudflare R2, and which third-party processors are used.',
    path: '/privacy',
  },
  refunds: {
    title: 'Refund Policy — Voicey',
    description:
      'Voicey refund policy: prepaid credits never expire, failed cloud jobs refund characters automatically, and how to resolve billing disputes.',
    path: '/refunds',
  },
};

export const WebLegalPage: React.FC<WebLegalPageProps> = ({ doc }) => {
  const current = LEGAL_DOCS[doc];
  const seo = LEGAL_SEO[doc];

  useSeo({
    title: seo.title,
    description: seo.description,
    path: seo.path,
  });

  return (
    <div className="min-h-screen voicey-atmosphere text-(--color-text) px-4 sm:px-6 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            aria-label="Back to Voicey Home"
            className="voicey-glass-pill rounded-full px-3.5 py-1.5 inline-flex items-center gap-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <BrandLogo variant="wordmark" size="xs" decorative />
          </Link>

          <div className="flex items-center gap-2">
            <nav aria-label="Legal documents" className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1">
              {(
                [
                  { id: 'terms', label: 'Terms', to: '/terms' },
                  { id: 'privacy', label: 'Privacy', to: '/privacy' },
                  { id: 'refunds', label: 'Refunds', to: '/refunds' },
                ] as const
              ).map((tab) => (
                <Link
                  key={tab.id}
                  to={tab.to}
                  className={[
                    'rounded-full px-3 py-1 text-xs font-medium transition-all',
                    doc === tab.id
                      ? 'voicey-segment-active text-(--color-text)'
                      : 'text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
            <ThemeToggle compact />
          </div>
        </div>

        <article className="voicey-glass-card rounded-3xl p-6 sm:p-10 space-y-6">
          <header className="space-y-1.5 border-b border-(--color-border)/50 pb-5">
            <h1 className="text-[28px] font-semibold tracking-tight text-(--color-text)">
              {current.title}
            </h1>
            <p className="text-sm text-(--color-text-secondary) max-w-[68ch]">{current.summary}</p>
            <p className="text-xs font-mono-tabular text-(--color-text-tertiary)">{current.updated}</p>
          </header>

          <div className="space-y-6 max-w-[68ch]">
            {current.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="text-[16px] font-semibold text-(--color-text)">{section.heading}</h2>
                <p className="text-[14px] leading-[1.65] text-(--color-text-secondary)">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <footer className="pt-5 border-t border-(--color-border)/50 text-xs text-(--color-text-tertiary)">
            Questions or billing inquiries? Contact{' '}
            <a
              href="mailto:support@heyvoicey.com"
              className="font-mono-tabular text-(--color-text) hover:text-(--color-system-blue) underline-offset-2 hover:underline"
            >
              support@heyvoicey.com
            </a>
            .
          </footer>
        </article>
      </div>
    </div>
  );
};
