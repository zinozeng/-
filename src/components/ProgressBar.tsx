interface ProgressBarProps {
  progress: { current: number; total: number };
}

export default function ProgressBar({ progress }: ProgressBarProps) {
  const percentage = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="progress-bar">
      <div
        className="progress-bar-fill"
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
