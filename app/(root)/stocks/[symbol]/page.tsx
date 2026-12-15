import React from 'react';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import TradingViewWidget from '@/components/TradingViewWidget';
import WatchlistButton from '@/components/WatchlistButton';
import {
  SYMBOL_INFO_WIDGET_CONFIG,
  CANDLE_CHART_WIDGET_CONFIG,
  BASELINE_WIDGET_CONFIG,
  TECHNICAL_ANALYSIS_WIDGET_CONFIG,
  COMPANY_PROFILE_WIDGET_CONFIG,
  COMPANY_FINANCIALS_WIDGET_CONFIG,
} from '@/lib/constants';
import { auth } from '@/lib/better-auth/auth';
import { getWatchlistSymbolsByEmail } from '@/lib/actions/watchlist.actions';
import { getStockProfile } from '@/lib/actions/finnhub.actions';

const StockDetails = async ({ params }: StockDetailsPageProps) => {
  const { symbol: rawSymbol } = await params;
  const symbol = decodeURIComponent(rawSymbol);
  const normalizedSymbol = symbol.trim().toUpperCase();
  const cleanSymbol = normalizedSymbol.includes(':')
    ? normalizedSymbol.split(':')[1]
    : normalizedSymbol;
  const scriptUrl = 'https://s3.tradingview.com/external-embedding/embed-widget-';

  const { company, tvSymbol } = await getStockProfile(normalizedSymbol);

  let isInWatchlist = false;
  try {
    const session = await auth?.api.getSession({
      headers: await headers(),
    });

    if (session?.user?.email) {
      const watchlistSymbols = await getWatchlistSymbolsByEmail(session.user.email);
      isInWatchlist =
        watchlistSymbols.includes(cleanSymbol) ||
        watchlistSymbols.includes(normalizedSymbol);
    }
  } catch (error) {
    unstable_rethrow(error);
    console.error('Failed to get watchlist symbols:', error);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 w-full">
      {/* Left Column */}
      <section className="flex flex-col gap-6 sm:gap-8">
        <TradingViewWidget
          scriptUrl={`${scriptUrl}symbol-info.js`}
          config={SYMBOL_INFO_WIDGET_CONFIG(tvSymbol)}
          height={170}
        />
        <TradingViewWidget
          scriptUrl={`${scriptUrl}advanced-chart.js`}
          config={CANDLE_CHART_WIDGET_CONFIG(tvSymbol)}
          height={600}
        />
        <TradingViewWidget
          scriptUrl={`${scriptUrl}advanced-chart.js`}
          config={BASELINE_WIDGET_CONFIG(tvSymbol)}
          height={600}
        />
      </section>

      {/* Right Column */}
      <section className="flex flex-col gap-6 sm:gap-8">
        <WatchlistButton
          symbol={cleanSymbol}
          company={company}
          isInWatchlist={isInWatchlist}
        />
        <TradingViewWidget
          scriptUrl={`${scriptUrl}technical-analysis.js`}
          config={TECHNICAL_ANALYSIS_WIDGET_CONFIG(tvSymbol)}
          height={400}
        />
        <TradingViewWidget
          scriptUrl={`${scriptUrl}symbol-profile.js`}
          config={COMPANY_PROFILE_WIDGET_CONFIG(tvSymbol)}
          height={440}
        />
        <TradingViewWidget
          scriptUrl={`${scriptUrl}financials.js`}
          config={COMPANY_FINANCIALS_WIDGET_CONFIG(tvSymbol)}
          height={464}
        />
      </section>
    </div>
  );
};

export default StockDetails;

