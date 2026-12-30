export type StatusTone = "open" | "pending" | "closed";

export interface StatusBadgeProps {
  readonly tone: StatusTone;
  readonly label: string;
}

export interface RewardBadgeProps {
  readonly reward: string;
}

export function StatusBadge({ tone, label }: StatusBadgeProps) {
  return <span className={`badge badge--${tone}`}>{label}</span>;
}

export function RewardBadge({ reward }: RewardBadgeProps) {
  return (
    <span className="badge badge--reward">
      <span className="visually-hidden">Reward: </span>
      {reward}
    </span>
  );
}
