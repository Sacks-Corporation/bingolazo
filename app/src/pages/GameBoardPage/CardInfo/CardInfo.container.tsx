import { CardInfo } from './CardInfo';

interface CardInfoContainerProps {
  name: string;
  cardNumber: number;
  markedCount: number;
  total: number;
}

export function CardInfoContainer({
  markedCount,
  total,
  ...props
}: CardInfoContainerProps) {
  return (
    <CardInfo
      {...props}
      markedCount={markedCount}
      total={total}
      progress={`${Math.round((markedCount / total) * 100)}%`}
    />
  );
}
