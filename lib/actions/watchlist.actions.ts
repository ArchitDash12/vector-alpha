'use server';

import { Watchlist } from '@/database/models/watchlist.model';
import { auth } from '@/lib/better-auth/auth';
import { getStockFinancialData } from '@/lib/actions/finnhub.actions';
import { findWatchlistSymbolsByEmail, resolveUserIdsByEmail } from '@/lib/watchlist';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

async function getAuthenticatedUserContext() {
  const session = await auth?.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.email) {
    return { error: 'Unauthorized' as const };
  }

  const resolved = await resolveUserIdsByEmail(session.user.email);
  if (!resolved) {
    return { error: 'User not found' as const };
  }

  return {
    primaryUserId: resolved.primaryUserId,
    userIds: resolved.userIds,
  };
}

export async function getWatchlistSymbolsByEmail(email: string): Promise<string[]> {
  return findWatchlistSymbolsByEmail(email);
}

export async function addToWatchlist(
  symbol: string,
  company: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanSymbol = symbol.trim().toUpperCase();
    if (!cleanSymbol) {
      return { success: false, error: 'Stock symbol is required' };
    }

    const userContext = await getAuthenticatedUserContext();
    if ('error' in userContext) {
      return { success: false, error: userContext.error };
    }

    const cleanCompany = company?.trim() || cleanSymbol;

    await Watchlist.findOneAndUpdate(
      { userId: userContext.primaryUserId, symbol: cleanSymbol },
      {
        userId: userContext.primaryUserId,
        symbol: cleanSymbol,
        company: cleanCompany,
        addedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    revalidatePath('/watchlist');
    revalidatePath(`/stocks/${cleanSymbol}`);
    revalidatePath('/', 'layout');

    return { success: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Failed to add ${symbol} to watchlist:`, error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to add to watchlist';
    return { success: false, error: errorMessage };
  }
}

export async function removeFromWatchlist(
  symbol: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanSymbol = symbol.trim().toUpperCase();
    if (!cleanSymbol) {
      return { success: false, error: 'Stock symbol is required' };
    }

    const userContext = await getAuthenticatedUserContext();
    if ('error' in userContext) {
      return { success: false, error: userContext.error };
    }

    await Watchlist.findOneAndDelete({
      userId: { $in: userContext.userIds },
      symbol: cleanSymbol,
    });

    revalidatePath('/watchlist');
    revalidatePath(`/stocks/${cleanSymbol}`);
    revalidatePath('/', 'layout');

    return { success: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Failed to remove ${symbol} from watchlist:`, error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to remove from watchlist';
    return { success: false, error: errorMessage };
  }
}

export async function getWatchlistWithData(): Promise<StockWithData[]> {
  try {
    const userContext = await getAuthenticatedUserContext();
    if ('error' in userContext) {
      return [];
    }

    const items = await Watchlist.find(
      userContext.userIds.length === 1
        ? { userId: userContext.userIds[0] }
        : { userId: { $in: userContext.userIds } }
    )
      .sort({ addedAt: -1 })
      .lean();

    if (!items || items.length === 0) {
      return [];
    }

    const enriched = await Promise.all(
      items.map(async (item) => {
        const cleanSymbol = String(item.symbol).trim().toUpperCase();
        const details = await getStockFinancialData(cleanSymbol);

        return {
          userId: String(item.userId),
          symbol: cleanSymbol,
          company: String(item.company || details.company || cleanSymbol),
          addedAt: item.addedAt ? new Date(item.addedAt) : new Date(),
          currentPrice: details.currentPrice,
          changePercent: details.changePercent,
          priceFormatted: details.priceFormatted,
          changeFormatted: details.changeFormatted,
          marketCap: details.marketCap,
          peRatio: details.peRatio,
        } satisfies StockWithData;
      })
    );

    return enriched;
  } catch (error) {
    unstable_rethrow(error);
    console.error('Failed to fetch watchlist with stock data:', error);
    return [];
  }
}
