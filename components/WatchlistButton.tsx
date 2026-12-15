'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { addToWatchlist, removeFromWatchlist } from '@/lib/actions/watchlist.actions';

const WatchlistButton = ({
  symbol,
  company,
  isInWatchlist = false,
  showTrashIcon = false,
  type = 'button',
  onWatchlistChange,
}: WatchlistButtonProps) => {
  const router = useRouter();
  const [inWatchlist, setInWatchlist] = useState(isInWatchlist);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setInWatchlist(isInWatchlist);
  }, [isInWatchlist]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const nextState = !inWatchlist;
    setInWatchlist(nextState);

    startTransition(async () => {
      try {
        if (nextState) {
          const res = await addToWatchlist(symbol, company || symbol);
          if (res?.success) {
            toast.success(`Added ${symbol} to watchlist`);
            onWatchlistChange?.(symbol, true);
            router.refresh();
          } else {
            setInWatchlist(!nextState);
            toast.error(res?.error || 'Failed to add to watchlist');
          }
        } else {
          const res = await removeFromWatchlist(symbol);
          if (res?.success) {
            toast.success(`Removed ${symbol} from watchlist`);
            onWatchlistChange?.(symbol, false);
            router.refresh();
          } else {
            setInWatchlist(!nextState);
            toast.error(res?.error || 'Failed to remove from watchlist');
          }
        }
      } catch {
        setInWatchlist(!nextState);
        toast.error('Something went wrong');
      }
    });
  };

  if (type === 'icon') {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={isPending}
        onClick={handleToggle}
        className={cn('watchlist-icon-btn p-0', inWatchlist && 'watchlist-icon-added')}
        aria-label={inWatchlist ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
        title={inWatchlist ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
      >
        <span className="watchlist-icon">
          {showTrashIcon && inWatchlist ? (
            <Trash2 className="trash-icon" />
          ) : (
            <Star
              className={cn('star-icon', inWatchlist && 'fill-yellow-500 text-yellow-500')}
            />
          )}
        </span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      disabled={isPending}
      onClick={handleToggle}
      className={cn('watchlist-btn', inWatchlist && 'watchlist-remove')}
    >
      {showTrashIcon && inWatchlist ? (
        <Trash2 className="trash-icon mr-2 inline-block" />
      ) : (
        <Star className={cn('star-icon mr-2 inline-block', inWatchlist && 'fill-current')} />
      )}
      <span>{inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}</span>
    </Button>
  );
};

export default WatchlistButton;
export { WatchlistButton };
