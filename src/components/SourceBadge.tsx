import { BookOpen } from 'lucide-react';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import type { SourceRef } from '../types/wisdom';

interface SourceBadgeProps {
  source?: SourceRef;
  label?: string;
  className?: string;
  alwaysShow?: boolean;
}

export function SourceBadge({
  source,
  label,
  className = '',
  alwaysShow = false,
}: SourceBadgeProps) {
  const { showSources } = useSourceVisibility();
  const text =
    label ||
    (source
      ? `${source.file}${source.pages ? ` · 第 ${source.pages} 页` : ''}${source.section ? ` · ${source.section}` : ''}`
      : '');

  if (!text || (!alwaysShow && !showSources)) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs ${className}`}
      style={{
        background: 'var(--bg-elevated)',
        color: 'var(--ink-secondary)',
        border: '1px solid var(--border-hairline)',
      }}
      title={`文献原文出处：${text}`}
    >
      <BookOpen className="h-3 w-3 shrink-0 opacity-75" />
      <span className="truncate">{text}</span>
    </span>
  );
}
