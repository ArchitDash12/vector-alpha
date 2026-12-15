'use server';

import { connectToDatabase } from '@/database/mongoose';
import { Watchlist } from '@/database/models/watchlist.model';
import { auth } from '@/lib/better-auth/auth';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';

export async function getWatchlistSymbolsByEmail(email: string): Promise<string[]> {
  try {
    if (!email) return [];

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;

    if (!db) {
      console.error('Database connection not established');
      return [];
    }

    const user =
      (await db.collection('user').findOne({ email })) ||
      (await db.collection('users').findOne({ email }));

    if (!user) {
      return [];
    }

    const userIdString = user._id ? user._id.toString() : '';
    const userAuthId = typeof user.id === 'string' ? user.id : '';
    const userIds = Array.from(new Set([userIdString, userAuthId].filter(Boolean)));

    if (userIds.length === 0) {
      return [];
    }

    const items = await Watchlist.find(
      userIds.length === 1 ? { userId: userIds[0] } : { userId: { $in: userIds } },
      { symbol: 1, _id: 0 }
    ).lean();

    return items.map((item) => String(item.symbol));
  } catch (error) {
    console.error(`Failed to fetch watchlist symbols for email ${email}:`, error);
    return [];
  }
}

export async function addToWatchlist(symbol: string, company: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth?.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.email) {
      return { success: false, error: 'Unauthorized' };
    }

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) return { success: false, error: 'Database connection failed' };

    const user =
      (await db.collection('user').findOne({ email: session.user.email })) ||
      (await db.collection('users').findOne({ email: session.user.email }));

    if (!user) return { success: false, error: 'User not found' };

    const userIdString = user._id ? user._id.toString() : '';
    const userAuthId = typeof user.id === 'string' ? user.id : '';
    const userId = userAuthId || userIdString;

    if (!userId) return { success: false, error: 'User ID not found' };

    const upperSymbol = symbol.toUpperCase();
    await Watchlist.findOneAndUpdate(
      { userId, symbol: upperSymbol },
      {
        userId,
        symbol: upperSymbol,
        company: company || upperSymbol,
        addedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    revalidatePath('/watchlist');
    revalidatePath(`/stocks/${upperSymbol}`);

    return { success: true };
  } catch (error) {
    console.error(`Failed to add ${symbol} to watchlist:`, error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to add to watchlist';
    return { success: false, error: errorMessage };
  }
}

export async function removeFromWatchlist(symbol: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth?.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.email) {
      return { success: false, error: 'Unauthorized' };
    }

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) return { success: false, error: 'Database connection failed' };

    const user =
      (await db.collection('user').findOne({ email: session.user.email })) ||
      (await db.collection('users').findOne({ email: session.user.email }));

    if (!user) return { success: false, error: 'User not found' };

    const userIdString = user._id ? user._id.toString() : '';
    const userAuthId = typeof user.id === 'string' ? user.id : '';
    const userIds = Array.from(new Set([userIdString, userAuthId].filter(Boolean)));

    if (userIds.length === 0) return { success: false, error: 'User ID not found' };

    const upperSymbol = symbol.toUpperCase();
    await Watchlist.findOneAndDelete({
      userId: { $in: userIds },
      symbol: upperSymbol,
    });

    revalidatePath('/watchlist');
    revalidatePath(`/stocks/${upperSymbol}`);

    return { success: true };
  } catch (error) {
    console.error(`Failed to remove ${symbol} from watchlist:`, error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to remove from watchlist';
    return { success: false, error: errorMessage };
  }
}
