"use client";

import { useCallback, useEffect, useState } from "react";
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
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: SearchCommandProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      controlledOnOpenChange?.(next);
    },
    [isControlled, controlledOnOpenChange]
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<StockWithWatchlistStatus[] | null>(null);
  const [watchlistOverrides, setWatchlistOverrides] = useState<{
    base: StockWithWatchlistStatus[] | undefined;
    map: Record<string, boolean>;
  }>({ base: initialStocks, map: {} });

  const trimmedSearch = searchTerm.trim();
  const isSearchMode = trimmedSearch.length > 0;

  const activeOverrides =
    watchlistOverrides.base === initialStocks ? watchlistOverrides.map : {};
  const baseStocks = isSearchMode ? (searchResults ?? []) : (initialStocks ?? []);
  const stocks = baseStocks.map((stock) =>
    stock.symbol in activeOverrides
      ? { ...stock, isInWatchlist: activeOverrides[stock.symbol] }
      : stock
  );
  const displayStocks = isSearchMode ? stocks : stocks.slice(0, 10);

  useEffect(() => {
    if (!enableShortcut) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (isControlled) {
          controlledOnOpenChange?.(!open);
        } else {
          setInternalOpen((prev) => !prev);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enableShortcut, isControlled, controlledOnOpenChange, open]);

  useEffect(() => {
    if (!trimmedSearch) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await searchStocks(trimmedSearch);
        if (!cancelled) {
          setSearchResults(results);
        }
      } catch {
        if (!cancelled) {
          setSearchResults([]);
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
  }, [trimmedSearch]);

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    if (!value.trim()) {
      setLoading(false);
      setSearchResults(null);
    } else {
      setLoading(true);
    }
  };

  const handleSelectStock = () => {
    setOpen(false);
    setSearchTerm("");
    setLoading(false);
    setSearchResults(null);
  };

  const handleWatchlistChange = (symbol: string, isAdded: boolean) => {
    setWatchlistOverrides((prev) => ({
      base: initialStocks,
      map:
        prev.base === initialStocks
          ? { ...prev.map, [symbol]: isAdded }
          : { [symbol]: isAdded },
    }));
    setSearchResults((prev) =>
      prev
        ? prev.map((stock) =>
            stock.symbol === symbol ? { ...stock, isInWatchlist: isAdded } : stock
          )
        : prev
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
        showCloseButton
        className="search-dialog"
      >
        <div className="search-field">
          <CommandInput
            placeholder="Search stocks..."
            value={searchTerm}
            onValueChange={handleSearchChange}
            className="search-input"
          />
          {loading && <Loader2 className="search-loader" />}
        </div>
        <CommandList className="search-list">
          {loading ? (
            <CommandEmpty className="search-list-empty">
              Loading...
            </CommandEmpty>
          ) : displayStocks.length === 0 ? (
            <div className="search-list-indicator">
              {isSearchMode ? "No results found" : "No stocks available"}
            </div>
          ) : (
            <ul>
              <div className="search-count">
                {isSearchMode ? "Search results" : "Popular stocks"}
                {` `}({displayStocks.length})
              </div>
              {displayStocks.map((stock) => (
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
