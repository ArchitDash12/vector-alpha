import React, { Suspense } from 'react';
import { Star } from 'lucide-react';
import SearchCommand from '@/components/SearchCommand';
import WatchlistTable from '@/components/WatchlistTable';
import { searchStocks } from '@/lib/actions/finnhub.actions';
import { getWatchlistWithData } from '@/lib/actions/watchlist.actions';

function WatchlistSkeleton() {
  return (
    <section className="flex flex-col gap-6 w-full">
      <div className="flex items-center justify-between gap-4">
        <div className="h-8 w-36 rounded bg-gray-800 animate-pulse" />
        <div className="h-10 w-28 rounded bg-gray-800 animate-pulse" />
      </div>
      <div className="w-full h-64 rounded-lg bg-gray-800 border border-gray-600 animate-pulse" />
    </section>
  );
}

async function WatchlistContent() {
  const [watchlist, initialStocks] = await Promise.all([
    getWatchlistWithData(),
    searchStocks(),
  ]);

  if (!watchlist || watchlist.length === 0) {
    return (
      <section className="watchlist-empty-container">
        <div className="watchlist-empty">
          <Star className="watchlist-star" />
          <h2 className="empty-title">Your watchlist is empty</h2>
          <p className="empty-description">
            Start building your watchlist by searching for stocks and clicking the star icon to add them.
          </p>
          <SearchCommand
            renderAs="button"
            label="Add Stock"
            initialStocks={initialStocks}
            enableShortcut={false}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6 w-full">
      <div className="flex items-center justify-between gap-4">
        <h1 className="watchlist-title">Watchlist</h1>
        <SearchCommand
          renderAs="button"
          label="Add Stock"
          initialStocks={initialStocks}
          enableShortcut={false}
        />
      </div>
      <WatchlistTable watchlist={watchlist} />
    </section>
  );
}

const WatchlistPage = () => {
  return (
    <Suspense fallback={<WatchlistSkeleton />}>
      <WatchlistContent />
    </Suspense>
  );
};

export default WatchlistPage;
