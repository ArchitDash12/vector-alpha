"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, TrendingUp } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command";
import { Button } from "./ui/button";
import Link from "next/link";
import { searchStocks } from "@/lib/actions/finnhub.actions";
import WatchlistButton from "./WatchlistButton";

export default function SearchCommand({
  renderAs = "button",
  label = "Search",
  initialStocks,
  enableShortcut = true,
}: SearchCommandProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [stocks, setStocks] = useState<StockWithWatchlistStatus[]>(initialStocks || []);

  const isSearchMode = !!searchTerm.trim();
  const displayStocks = isSearchMode ? stocks : stocks?.slice(0, 10);

  const initialStocksRef = useRef(initialStocks);
  initialStocksRef.current = initialStocks;

  const searchTermRef = useRef(searchTerm);
  searchTermRef.current = searchTerm;

  useEffect(() => {
    if (!initialStocks) return;
    if (!searchTermRef.current.trim()) {
      setStocks(initialStocks);
    } else {
      const watchlistMap = new Map(
        initialStocks.map((s) => [s.symbol, s.isInWatchlist])
      );
      setStocks((prev) =>
        prev.map((s) =>
          watchlistMap.has(s.symbol)
            ? { ...s, isInWatchlist: watchlistMap.get(s.symbol)! }
            : s
        )
      );
    }
  }, [initialStocks]);

  useEffect(() => {
    if (!enableShortcut) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enableShortcut]);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setLoading(false);
      setStocks(initialStocksRef.current || []);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchStocks(trimmed);
        if (!cancelled) {
          setStocks(results);
        }
      } catch {
        if (!cancelled) {
          setStocks([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const handleSelectStock = () => {
    setOpen(false);
    setSearchTerm("");
    setStocks(initialStocks || []);
  };

  const handleWatchlistChange = (symbol: string, isAdded: boolean) => {
    setStocks((prev) =>
      prev.map((stock) =>
        stock.symbol === symbol ? { ...stock, isInWatchlist: isAdded } : stock
      )
    );
  };

  return (
    <>
      {renderAs === "text" && (
        <span onClick={() => setOpen(true)} className="search-text">
          {label}
        </span>
      )}
      {renderAs === "button" && (
        <Button onClick={() => setOpen(true)} className="search-btn">
          {label}
        </Button>
      )}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        className="search-dialog"
      >
        <div className="search-field">
          <CommandInput
            placeholder="Search stocks..."
            value={searchTerm}
            onValueChange={setSearchTerm}
            className="search-input"
          />
          {loading && <Loader2 className="search-loader" />}
        </div>
        <CommandList className="search-list">
          {loading ? (
            <CommandEmpty className="search-list-empty">
              Loading...
            </CommandEmpty>
          ) : displayStocks?.length === 0 ? (
            <div className="search-list-indicator">
              {isSearchMode ? "No results found" : "No stocks available"}
            </div>
          ) : (
            <ul>
              <div className="search-count">
                {isSearchMode ? "Search results" : "Popular stocks"}
                {` `}({displayStocks?.length || 0})
              </div>
              {displayStocks?.map((stock) => (
                <li
                  key={stock.symbol}
                  className="search-item flex items-center justify-between gap-2 border-b border-gray-600 last:border-b-0 pb-2"
                >
                  <Link
                    href={`/stocks/${stock.symbol}`}
                    onClick={handleSelectStock}
                    className="search-item-link flex-1 border-b-0 min-w-0"
                  >
                    <TrendingUp className="h-4 w-4 text-gray-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="search-item-name truncate">
                        {stock.name}
                      </div>
                      <div className="text-sm text-gray-500 truncate">
                        {stock.symbol} | {stock.exchange} | {stock.type}
                      </div>
                    </div>
                  </Link>
                  <WatchlistButton
                    symbol={stock.symbol}
                    company={stock.name}
                    isInWatchlist={stock.isInWatchlist}
                    type="icon"
                    onWatchlistChange={handleWatchlistChange}
                  />
                </li>
              ))}
            </ul>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}

export { SearchCommand };
