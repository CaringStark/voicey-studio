import React, { useState } from 'react';
import { Check, Flag, Loader2 } from 'lucide-react';
import type { AbuseReportRecord, AbuseReportStatus } from '../../../../../shared';
import { formatAdminDate } from './adminFormat';
import { AdminEmpty, AdminPageHeader, AdminPanel } from './AdminKit';

interface AdminAbuseTabProps {
  reports: AbuseReportRecord[];
  reportFilter: '' | AbuseReportStatus;
  onChangeReportFilter: (filter: '' | AbuseReportStatus) => void;
  onUpdateReportStatus: (reportId: string, status: AbuseReportStatus) => Promise<void>;
}

export const AdminAbuseTab: React.FC<AdminAbuseTabProps> = ({
  reports,
  reportFilter,
  onChangeReportFilter,
  onUpdateReportStatus,
}) => {
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);

  const handleReportAction = async (id: string, status: AbuseReportStatus) => {
    setUpdatingReportId(id);
    try {
      await onUpdateReportStatus(id, status);
    } finally {
      setUpdatingReportId(null);
    }
  };

  const openCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Moderation"
        title="Abuse reports"
        description="Review flagged audio or cloned voices and move reports through the moderation queue."
        actions={
          <div className="voicey-glass-pill inline-flex items-center gap-1 rounded-full p-1 text-[11px]">
            {(
              [
                ['', 'All'],
                ['open', 'Open'],
                ['reviewed', 'Reviewed'],
                ['dismissed', 'Dismissed'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => onChangeReportFilter(value)}
                className={[
                  'rounded-full px-3 py-1 font-medium cursor-pointer transition-all',
                  reportFilter === value
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'text-(--color-text-secondary) hover:text-(--color-text)',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <AdminPanel
        title={`Queue (${reports.length})`}
        description={
          openCount > 0
            ? `${openCount} report${openCount === 1 ? '' : 's'} still open and awaiting review.`
            : 'No open reports in the current filter.'
        }
        icon={Flag}
      >
        {reports.length === 0 ? (
          <AdminEmpty
            icon={Flag}
            title="No abuse reports match this filter"
            hint="Reports submitted from the studio or history page appear here for moderation."
          />
        ) : (
          <div className="space-y-2.5">
            {reports.map((report) => {
              const busy = updatingReportId === report.id;
              return (
                <div
                  key={report.id}
                  className="rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={[
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                          report.status === 'open'
                            ? 'bg-(--color-warning-soft) text-(--color-warning)'
                            : report.status === 'reviewed'
                              ? 'bg-(--color-success-soft) text-(--color-success)'
                              : 'bg-(--color-surface-muted) text-(--color-text-tertiary)',
                        ].join(' ')}
                      >
                        {report.status}
                      </span>
                      <span className="text-xs font-semibold text-(--color-text)">
                        {report.reporter_email || 'Deleted / unknown user'}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                        {formatAdminDate(report.created_at)}
                      </span>
                    </div>

                    <p className="text-xs text-(--color-text) leading-relaxed">{report.reason}</p>

                    <div className="text-[11px] text-(--color-text-secondary) flex flex-wrap gap-3">
                      {report.target_job_id && (
                        <span>
                          Job: <span className="font-mono-tabular">{report.target_job_id}</span>
                          {report.target_job_preview ? ` (“${report.target_job_preview}”)` : ''}
                        </span>
                      )}
                      {report.target_voice_id && (
                        <span>
                          Voice: <span className="font-mono-tabular">{report.target_voice_id}</span>
                          {report.target_voice_name ? ` (${report.target_voice_name})` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {report.status !== 'reviewed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'reviewed')}
                        className="rounded-full bg-(--color-success) text-white px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                      >
                        {busy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Check className="w-3 h-3" />
                        )}
                        <span>Reviewed</span>
                      </button>
                    )}
                    {report.status !== 'dismissed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'dismissed')}
                        className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
                      >
                        Dismiss
                      </button>
                    )}
                    {report.status !== 'open' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'open')}
                        className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-warning) cursor-pointer disabled:opacity-45"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminPanel>
    </div>
  );
};
