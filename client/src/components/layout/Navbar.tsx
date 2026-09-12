import { Link, useLocation } from "wouter";
import { Menu, LogOut, Shield, ChevronDown, Wallet, User } from "lucide-react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TRADING_GAMES } from "@/lib/tradingGames";
import { SymbolIcon } from "@/components/SymbolIcon";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { useUserBalance } from "@/hooks/use-bets";

interface NavbarProps {
  onSelectGame?: (gameId: string) => void;
  selectedGameId?: string;
}

export function Navbar({ onSelectGame, selectedGameId }: NavbarProps) {
  const { data: user } = useAuth();
  const logout = useLogout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data: balanceData } = useUserBalance();
  const [, setLocation] = useLocation();

  const goTo = (tab: string) => {
    setLocation(`/?tab=${tab}`);
  };
  
  const selectedGame = TRADING_GAMES.find(g => g.id === selectedGameId);
  const displayBalance = balanceData?.balance != null
    ? Math.floor(parseFloat(balanceData.balance))
    : user?.balance != null
      ? Math.floor(parseFloat(user.balance))
      : null;

  return (
    <header className="flex h-14 lg:h-16 items-center border-b border-border bg-card px-2 sm:px-3 lg:px-6 overflow-hidden">
      <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-6 flex-1 min-w-0">
        <Link href="/" className="flex items-center hover:opacity-90 transition-opacity shrink-0">
          <img
            src="/vora-logo.png"
            alt="VORA Markets"
            className="h-8 sm:h-10 w-auto max-w-[105px] sm:max-w-[135px] lg:max-w-none object-contain"
          />
        </Link>
        
        {/* Mobile: Current game dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="lg:hidden flex min-w-0 items-center gap-1 text-xs h-8 px-1.5 sm:px-2">
              <span className="max-w-[62px] sm:max-w-[80px] truncate">{selectedGame?.label || '종목선택'}</span>
              <ChevronDown className="w-3 h-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            {TRADING_GAMES.map(game => (
              <DropdownMenuItem
                key={game.id}
                onClick={() => onSelectGame?.(game.id)}
                className={cn(
                  "cursor-pointer",
                  selectedGameId === game.id && "bg-primary/10 text-primary"
                )}
              >
                {game.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        
        {/* Desktop: Game tabs */}
        <nav className="hidden lg:flex items-center gap-2 text-sm font-medium">
          {TRADING_GAMES.map(game => (
            <button
              key={game.id}
              onClick={() => onSelectGame?.(game.id)}
              data-testid={`nav-game-${game.id}`}
              className={cn(
                "flex items-center gap-1.5 px-4 py-1.5 rounded-md transition-all text-xs",
                selectedGameId === game.id 
                  ? 'bg-primary/20 text-primary' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
              )}
            >
              <SymbolIcon symbol={game.symbol} size={16} />
              <span className="font-medium">{game.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Desktop: Page navigation links */}
      {user && (
        <nav className="hidden lg:flex items-center gap-2 border-l border-border pl-4 ml-2 shrink-0">
          {[
            { label: '거래내역', tab: 'history' },
            { label: '입금신청', tab: 'deposit' },
            { label: '출금신청', tab: 'withdraw' },
            { label: '공지사항', tab: 'notice' },
            { label: '고객센터', tab: 'cs' },
            { label: '쪽지함', tab: 'messages' },
          ].map(({ label, tab }) => (
            <button
              key={tab}
              onClick={() => goTo(tab)}
              className="text-muted-foreground hover:text-amber-500 transition-colors text-xs font-medium px-3 py-1 rounded hover:bg-muted/30 whitespace-nowrap"
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {/* Mobile: Hamburger menu for page navigation */}
      {user && (
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="sm" className="lg:hidden px-1.5 sm:px-2 h-8">
              <Menu className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 bg-card border-border">
            <SheetHeader className="p-4 border-b border-border">
              <SheetTitle className="text-sm font-semibold text-left">메뉴</SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col p-3 gap-1">
              {[
                { label: '거래내역', tab: 'history' },
                { label: '입금신청', tab: 'deposit' },
                { label: '출금신청', tab: 'withdraw' },
                { label: '공지사항', tab: 'notice' },
                { label: '고객센터', tab: 'cs' },
                { label: '쪽지함', tab: 'messages' },
              ].map(({ label, tab }) => (
                <button
                  key={tab}
                  onClick={() => { goTo(tab); setMobileMenuOpen(false); }}
                  className="text-left text-sm font-medium text-muted-foreground hover:text-amber-500 px-3 py-2.5 rounded-md hover:bg-muted/30 transition-colors"
                >
                  {label}
                </button>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      )}

      <div className="flex items-center gap-1 sm:gap-2 lg:gap-3 shrink-0 ml-auto">
        {/* Balance Badge */}
        {user && displayBalance !== null && (
          <div
            data-testid="text-navbar-balance"
            className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary/10 border border-primary/20"
          >
            <Wallet className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-primary shrink-0" />
            <span className="hidden lg:inline text-xs text-primary/70">보유금액</span>
            <span className="text-xs lg:text-sm font-bold font-mono text-primary">
              <span className="hidden sm:inline">₩</span>{displayBalance.toLocaleString()}
              <span className="hidden lg:inline">원</span>
            </span>
          </div>
        )}

        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1 lg:gap-2 font-medium px-1.5 sm:px-2 lg:px-3">
                <User className="h-4 w-4 shrink-0 sm:hidden" />
                <span className="hidden sm:inline text-foreground text-xs lg:text-sm max-w-[60px] lg:max-w-none truncate">{user.username}</span>
                {user.role === 'admin' && (
                  <Shield className="w-3 h-3 lg:w-4 lg:h-4 text-primary" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <div className="px-2 py-1.5 text-sm">
                <p className="font-medium">{user.username}</p>
                <p className="text-xs text-muted-foreground">
                  보유금액: {Math.floor(parseFloat(user.balance)).toLocaleString()}원
                </p>
                {(user as any).grade && (
                  <p className="text-xs text-primary font-medium mt-0.5">
                    등급: {(user as any).grade}
                  </p>
                )}
              </div>
              <DropdownMenuSeparator />
              {user.role === 'admin' && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="flex items-center gap-2 cursor-pointer">
                      <Shield className="w-4 h-4" />
                      관리자 패널
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem 
                onClick={() => logout.mutate()}
                className="text-destructive cursor-pointer"
              >
                <LogOut className="w-4 h-4 mr-2" />
                로그아웃
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  );
}
