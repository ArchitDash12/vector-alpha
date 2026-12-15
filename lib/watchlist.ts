import { connectToDatabase } from '@/database/mongoose';
import { Watchlist } from '@/database/models/watchlist.model';

export type ResolvedUserIds = {
  primaryUserId: string;
  userIds: string[];
};

/**
 * Resolves all stored user ID variants (BetterAuth `id` and MongoDB `_id`) for an email.
 */
export async function resolveUserIdsByEmail(email: string): Promise<ResolvedUserIds | null> {
  if (!email) return null;

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;

  if (!db) {
    console.error('Database connection not established');
    return null;
  }

  const user =
    (await db.collection('user').findOne({ email })) ||
    (await db.collection('users').findOne({ email }));

  if (!user) return null;

  const userIdString = user._id ? user._id.toString() : '';
  const userAuthId = typeof user.id === 'string' ? user.id : '';
  const userIds = Array.from(new Set([userIdString, userAuthId].filter(Boolean)));

  if (userIds.length === 0) return null;

  return {
    primaryUserId: userAuthId || userIdString,
    userIds,
  };
}

/**
 * Queries saved watchlist symbols for a user email without importing server actions.
 */
export async function findWatchlistSymbolsByEmail(email: string): Promise<string[]> {
  try {
    const resolved = await resolveUserIdsByEmail(email);
    if (!resolved) return [];

    const items = await Watchlist.find(
      resolved.userIds.length === 1
        ? { userId: resolved.userIds[0] }
        : { userId: { $in: resolved.userIds } },
      { symbol: 1, _id: 0 }
    ).lean();

    return items.map((item) => String(item.symbol));
  } catch (error) {
    console.error(`Failed to fetch watchlist symbols for email ${email}:`, error);
    return [];
  }
}
