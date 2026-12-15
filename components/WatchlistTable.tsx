'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import WatchlistButton from '@/components/WatchlistButton';
import { WATCHLIST_TABLE_HEADER } from '@/lib/constants';
import { getChangeColorClass } from '@/lib/utils';

const WatchlistTable = ({ watchlist }: WatchlistTableProps) => {
  const router = useRouter();
  const [removedState, setRemovedState] = useState<{
    watchlist: StockWithData[];
    symbols: string[];
  }>({ watchlist, symbols: [] });

  const activeRemovedSymbols =
    removedState.watchlist === watchlist ? removedState.symbols : [];
  const items = watchlist.filter(
    (item) => !activeRemovedSymbols.includes(item.symbol)
  );

  const handleWatchlistChange = (symbol: string, isAdded: boolean) => {
    if (!isAdded) {
      setRemovedState((prev) => ({
        watchlist,
        symbols: prev.watchlist === watchlist ? [...prev.symbols, symbol] : [symbol],
      }));
    }
  };

  return (
    <div className="watchlist-table">
      <Table>
        <TableHeader>
          <TableRow className="table-header-row">
            {WATCHLIST_TABLE_HEADER.map((header) => (
              <TableHead key={header} className="table-header">
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow className="border-b border-gray-600">
              <TableCell
                colSpan={WATCHLIST_TABLE_HEADER.length}
                className="text-center py-8 text-gray-500"
              >
                Your watchlist is empty.
              </TableCell>
            </TableRow>
          ) : (
            items.map((item) => (
              <TableRow
                key={item.symbol}
                className="table-row"
                onClick={() => router.push(`/stocks/${item.symbol}`)}
              >
                <TableCell className="pl-4 table-cell">{item.company}</TableCell>
                <TableCell className="table-cell">{item.symbol}</TableCell>
                <TableCell className="table-cell">
                  {item.priceFormatted || 'N/A'}
                </TableCell>
                <TableCell className="table-cell">
                  <span className={getChangeColorClass(item.changePercent)}>
                    {item.changeFormatted || 'N/A'}
                  </span>
                </TableCell>
                <TableCell className="table-cell">
                  {item.marketCap || 'N/A'}
                </TableCell>
                <TableCell className="table-cell">
                  {item.peRatio || 'N/A'}
                </TableCell>
                <TableCell className="table-cell">
                  <Button
                    type="button"
                    variant="ghost"
                    className="add-alert"
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.info(`Price alerts for ${item.symbol} coming soon`);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Alert</span>
                  </Button>
                </TableCell>
                <TableCell className="table-cell">
                  <WatchlistButton
                    symbol={item.symbol}
                    company={item.company}
                    isInWatchlist={true}
                    showTrashIcon={true}
                    type="icon"
                    onWatchlistChange={handleWatchlistChange}
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};

export default WatchlistTable;
export { WatchlistTable };
