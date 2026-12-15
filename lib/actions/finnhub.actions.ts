'use server';

import { formatArticle, formatChangePercent, formatMarketCapValue, formatPrice, getDateRange, validateArticle } from '@/lib/utils';
import { POPULAR_STOCK_SYMBOLS } from '@/lib/constants';
import { auth } from '@/lib/better-auth/auth';
import { findWatchlistSymbolsByEmail } from '@/lib/watchlist';
import { headers } from 'next/headers';
import { cache } from 'react';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const NEXT_PUBLIC_FINNHUB_API_KEY =
  process.env.NEXT_PUBLIC_FINNHUB_API_KEY || process.env.FINNHUB_API_KEY || '';

export async function fetchJSON<T = unknown>(
  url: string,
  revalidateSeconds?: number
): Promise<T> {
  const options: RequestInit =
    typeof revalidateSeconds === 'number'
      ? {
          cache: 'force-cache',
          next: { revalidate: revalidateSeconds },
        }
      : {
          cache: 'no-store',
        };

  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`Finnhub request failed with status ${response.status}: ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

export async function getNews(symbols?: string[]): Promise<MarketNewsArticle[]> {
  try {
    const cleanSymbols = (symbols || [])
      .map((sym) => sym.trim().toUpperCase())
      .filter((sym) => sym.length > 0);

    // If symbols exist:
    if (cleanSymbols.length > 0) {
      const { from, to } = getDateRange(5);
      const collectedArticles: MarketNewsArticle[] = [];
      const seenUrls = new Set<string>();
      const seenHeadlines = new Set<string>();
      const symbolNewsCache = new Map<string, RawNewsArticle[]>();
      const symbolTracker = new Map<string, number>();

      // Loop max 6 times, round-robin through symbols
      for (let i = 0; i < 6; i++) {
        const symbol = cleanSymbols[i % cleanSymbols.length];

        if (!symbolNewsCache.has(symbol)) {
          try {
            const url = `${FINNHUB_BASE_URL}/company-news?symbol=${encodeURIComponent(
              symbol
            )}&from=${from}&to=${to}&token=${NEXT_PUBLIC_FINNHUB_API_KEY}`;
            const news = await fetchJSON<RawNewsArticle[]>(url);
            symbolNewsCache.set(symbol, Array.isArray(news) ? news : []);
            symbolTracker.set(symbol, 0);
          } catch (fetchError) {
            console.error(`Failed to fetch company news for ${symbol}:`, fetchError);
            symbolNewsCache.set(symbol, []);
            symbolTracker.set(symbol, 0);
          }
        }

        const articles = symbolNewsCache.get(symbol) || [];
        let index = symbolTracker.get(symbol) || 0;

        while (index < articles.length) {
          const rawArticle = articles[index++];
          symbolTracker.set(symbol, index);

          if (
            validateArticle(rawArticle) &&
            rawArticle.url &&
            !seenUrls.has(rawArticle.url) &&
            rawArticle.headline &&
            !seenHeadlines.has(rawArticle.headline)
          ) {
            seenUrls.add(rawArticle.url);
            seenHeadlines.add(rawArticle.headline);
            collectedArticles.push(
              formatArticle(rawArticle, true, symbol, collectedArticles.length)
            );
            break; // Take one valid article per round
          }
        }
      }

      if (collectedArticles.length > 0) {
        collectedArticles.sort((a, b) => b.datetime - a.datetime);
        return collectedArticles.slice(0, 6);
      }
    }

    // If no symbols (or fallback if symbol news was empty):
    const generalNewsUrl = `${FINNHUB_BASE_URL}/news?category=general&token=${NEXT_PUBLIC_FINNHUB_API_KEY}`;
    const rawGeneralArticles = await fetchJSON<RawNewsArticle[]>(generalNewsUrl);
    const articlesList = Array.isArray(rawGeneralArticles) ? rawGeneralArticles : [];

    const validArticles: MarketNewsArticle[] = [];
    const seenIds = new Set<number>();
    const seenUrls = new Set<string>();
    const seenHeadlines = new Set<string>();

    for (let i = 0; i < articlesList.length; i++) {
      const rawArticle = articlesList[i];

      // Always validate articles before formatting
      if (!validateArticle(rawArticle)) continue;

      const { id, url, headline } = rawArticle;

      // Deduplicate by id/url/headline
      if (
        (id !== undefined && seenIds.has(id)) ||
        (url && seenUrls.has(url)) ||
        (headline && seenHeadlines.has(headline))
      ) {
        continue;
      }

      if (id !== undefined) seenIds.add(id);
      if (url) seenUrls.add(url);
      if (headline) seenHeadlines.add(headline);

      validArticles.push(formatArticle(rawArticle, false, undefined, i));

      // Take top 6
      if (validArticles.length >= 6) {
        break;
      }
    }

    return validArticles;
  } catch (error) {
    console.error('Error fetching news:', error);
    throw new Error('Failed to fetch news');
  }
}

export const searchStocks = cache(async (query?: string): Promise<StockWithWatchlistStatus[]> => {
  try {
    const token = process.env.FINNHUB_API_KEY || NEXT_PUBLIC_FINNHUB_API_KEY;
    if (!token) {
      // If no token, log and return empty to avoid throwing per requirements
      console.error('Error in stock search:', new Error('FINNHUB API key is not configured'));
      return [];
    }

    const trimmed = typeof query === 'string' ? query.trim() : '';

    let watchlistSet = new Set<string>();
    try {
      const session = await auth?.api.getSession({
        headers: await headers(),
      });
      if (session?.user?.email) {
        const symbols = await findWatchlistSymbolsByEmail(session.user.email);
        watchlistSet = new Set(symbols.map((s) => s.trim().toUpperCase()));
      }
    } catch (e) {
      console.error('Error fetching watchlist symbols during search:', e);
    }

    let results: FinnhubSearchResult[] = [];

    if (!trimmed) {
      // Fetch top 10 popular symbols' profiles
      const top = POPULAR_STOCK_SYMBOLS.slice(0, 10);
      const profiles = await Promise.all(
        top.map(async (sym) => {
          try {
            const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${token}`;
            // Revalidate every hour
            const profile = await fetchJSON<any>(url, 3600);
            return { sym, profile } as { sym: string; profile: any };
          } catch (e) {
            console.error('Error fetching profile2 for', sym, e);
            return { sym, profile: null } as { sym: string; profile: any };
          }
        })
      );

      results = profiles
        .map(({ sym, profile }) => {
          const symbol = sym.toUpperCase();
          const name: string | undefined = profile?.name || profile?.ticker || undefined;
          const exchange: string | undefined = profile?.exchange || undefined;
          if (!name) return undefined;
          const r: FinnhubSearchResult = {
            symbol,
            description: name,
            displaySymbol: symbol,
            type: 'Common Stock',
          };
          // We don't include exchange in FinnhubSearchResult type, so carry via mapping later using profile
          // To keep pipeline simple, attach exchange via closure map stage
          // We'll reconstruct exchange when mapping to final type
          (r as any).__exchange = exchange; // internal only
          return r;
        })
        .filter((x): x is FinnhubSearchResult => Boolean(x));
    } else {
      const url = `${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&token=${token}`;
      const data = await fetchJSON<FinnhubSearchResponse>(url, 1800);
      results = Array.isArray(data?.result) ? data.result : [];
    }

    const mapped: StockWithWatchlistStatus[] = results
      .map((r) => {
        const upper = (r.symbol || '').toUpperCase();
        const name = r.description || upper;
        const exchangeFromDisplay = (r.displaySymbol as string | undefined) || undefined;
        const exchangeFromProfile = (r as any).__exchange as string | undefined;
        const exchange = exchangeFromDisplay || exchangeFromProfile || 'US';
        const type = r.type || 'Stock';
        const item: StockWithWatchlistStatus = {
          symbol: upper,
          name,
          exchange,
          type,
          isInWatchlist: watchlistSet.has(upper),
        };
        return item;
      })
      .slice(0, 15);

    return mapped;
  } catch (err) {
    console.error('Error in stock search:', err);
    return [];
  }
});

function formatTradingViewSymbol(symbol: string, exchange?: string): string {
  const upper = symbol.trim().toUpperCase();
  if (upper.includes(':')) return upper;

  const ex = (exchange || '').toUpperCase();
  if (ex.includes('NASDAQ')) return `NASDAQ:${upper}`;
  if (ex.includes('NEW YORK STOCK EXCHANGE') || ex.includes('NYSE')) return `NYSE:${upper}`;
  if (ex.includes('AMEX') || ex.includes('NYSE ARCA')) return `AMEX:${upper}`;

  return upper;
}

export const getStockProfile = cache(
  async (symbol: string): Promise<{ company: string; tvSymbol: string }> => {
    const upper = symbol.trim().toUpperCase();
    try {
      const token = process.env.FINNHUB_API_KEY || NEXT_PUBLIC_FINNHUB_API_KEY;
      if (!token) {
        return { company: upper, tvSymbol: upper };
      }

      const cleanSymbol = upper.includes(':') ? upper.split(':')[1] : upper;
      const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(cleanSymbol)}&token=${token}`;
      const profile = await fetchJSON<{ name?: string; exchange?: string }>(url, 3600);

      const company = profile?.name?.trim() || upper;
      const tvSymbol = formatTradingViewSymbol(upper, profile?.exchange);
      return { company, tvSymbol };
    } catch (err) {
      console.error(`Error fetching stock profile for ${upper}:`, err);
      return { company: upper, tvSymbol: upper };
    }
  }
);

export const getStockFinancialData = cache(
  async (symbol: string): Promise<{
    company: string;
    currentPrice?: number;
    changePercent?: number;
    priceFormatted: string;
    changeFormatted: string;
    marketCap: string;
    peRatio: string;
  }> => {
    const upper = symbol.trim().toUpperCase();
    const cleanSymbol = upper.includes(':') ? upper.split(':')[1] : upper;
    const token = process.env.FINNHUB_API_KEY || NEXT_PUBLIC_FINNHUB_API_KEY;

    if (!token) {
      return {
        company: cleanSymbol,
        priceFormatted: 'N/A',
        changeFormatted: 'N/A',
        marketCap: 'N/A',
        peRatio: 'N/A',
      };
    }

    const quoteUrl = `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(cleanSymbol)}&token=${token}`;
    const profileUrl = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(cleanSymbol)}&token=${token}`;
    const financialsUrl = `${FINNHUB_BASE_URL}/stock/metric?symbol=${encodeURIComponent(cleanSymbol)}&metric=all&token=${token}`;

    const [quoteRes, profileRes, financialsRes] = await Promise.allSettled([
      fetchJSON<QuoteData>(quoteUrl),
      fetchJSON<ProfileData>(profileUrl, 3600),
      fetchJSON<FinancialsData>(financialsUrl, 3600),
    ]);

    const quote = quoteRes.status === 'fulfilled' ? quoteRes.value : undefined;
    const profile = profileRes.status === 'fulfilled' ? profileRes.value : undefined;
    const financials = financialsRes.status === 'fulfilled' ? financialsRes.value : undefined;

    const currentPrice =
      typeof quote?.c === 'number' && Number.isFinite(quote.c) && quote.c > 0
        ? quote.c
        : undefined;
    const changePercent =
      typeof quote?.dp === 'number' && Number.isFinite(quote.dp)
        ? quote.dp
        : undefined;

    const priceFormatted = currentPrice !== undefined ? formatPrice(currentPrice) : 'N/A';
    const changeFormatted =
      changePercent !== undefined
        ? formatChangePercent(changePercent) || '0.00%'
        : 'N/A';

    // Finnhub profile2 reports marketCapitalization in millions
    const marketCap =
      typeof profile?.marketCapitalization === 'number' &&
      Number.isFinite(profile.marketCapitalization) &&
      profile.marketCapitalization > 0
        ? formatMarketCapValue(profile.marketCapitalization * 1_000_000)
        : 'N/A';

    const rawPe =
      financials?.metric?.peBasicExclExtraTTM ??
      financials?.metric?.peExclExtraTTM ??
      financials?.metric?.peTTM ??
      financials?.metric?.peNormalizedAnnual ??
      financials?.metric?.peAnnual;

    const peRatio =
      typeof rawPe === 'number' && Number.isFinite(rawPe) && rawPe > 0
        ? rawPe.toFixed(2)
        : 'N/A';

    return {
      company: profile?.name?.trim() || cleanSymbol,
      currentPrice,
      changePercent,
      priceFormatted,
      changeFormatted,
      marketCap,
      peRatio,
    };
  }
);

