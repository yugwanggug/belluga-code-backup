import { useState, useEffect, useRef } from "react";
import { SymbolIcon } from "@/components/SymbolIcon";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Shield, Zap, Headphones, TrendingUp, Lock, Award, X, ChevronDown, ChevronLeft, ChevronRight, Phone, Mail, MessageCircle, History, Wallet, Menu, Bell, FileText, Check, Calendar as CalendarIcon, RefreshCw, UserCog, ArrowDownCircle, ArrowUpCircle, Clock, CheckCircle, XCircle } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLogin, useRegister, useAuth, useLogout } from "@/hooks/use-auth";
import { useUserWebSocket } from "@/hooks/use-user-websocket";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const CRYPTO_ASSETS = [
  { symbol: "NASDAQ100", name: "Nasdaq 100" },
  { symbol: "SP500", name: "S&P 500" },
  { symbol: "HANGSENG", name: "Hang Seng" },
  { symbol: "KOSPI", name: "KOSPI" },
  { symbol: "DAX", name: "DAX" },
  { symbol: "NIKKEI225", name: "Nikkei 225" },
];

const KOREAN_BANKS = [
  "KB국민은행", "신한은행", "우리은행", "하나은행", "NH농협은행",
  "IBK기업은행", "SC제일은행", "한국씨티은행", "KDB산업은행",
  "카카오뱅크", "케이뱅크", "토스뱅크",
  "수협은행", "새마을금고", "신협", "우체국",
  "IM뱅크 (구 대구은행)", "부산은행", "광주은행", "전북은행", "경남은행", "제주은행",
  "산림조합", "저축은행",
];

const KOREAN_REGIONS = [
  "서울특별시", "부산광역시", "대구광역시", "인천광역시", "광주광역시",
  "대전광역시", "울산광역시", "세종특별자치시", "경기도", "강원도",
  "충청북도", "충청남도", "전라북도", "전라남도", "경상북도", "경상남도", "제주특별자치도",
];

function isWithinOperatingHours(): boolean {
  return true; // 24시간 운영
}

interface LandingMarketData {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  priceHistory: number[];
}

const TRADING_MARKETS: LandingMarketData[] = [
  { symbol: "NASDAQ100", name: "Nasdaq 100", price: 21000.0, changePercent: 0, priceHistory: [] },
  { symbol: "SP500", name: "S&P 500", price: 5300.0, changePercent: 0, priceHistory: [] },
  { symbol: "HANGSENG", name: "Hang Seng", price: 18500.0, changePercent: 0, priceHistory: [] },
  { symbol: "KOSPI", name: "KOSPI", price: 2700.0, changePercent: 0, priceHistory: [] },
  { symbol: "DAX", name: "DAX", price: 18500.0, changePercent: 0, priceHistory: [] },
  { symbol: "NIKKEI225", name: "Nikkei 225", price: 38000.0, changePercent: 0, priceHistory: [] },
];

const MARKET_OVERVIEW_MARKETS: LandingMarketData[] = [
  { symbol: "NASDAQ100", name: "Nasdaq 100", price: 0, changePercent: 0, priceHistory: [] },
  { symbol: "SP500", name: "S&P 500", price: 0, changePercent: 0, priceHistory: [] },
  { symbol: "HANGSENG", name: "Hang Seng", price: 0, changePercent: 0, priceHistory: [] },
  { symbol: "KOSPI", name: "KOSPI", price: 0, changePercent: 0, priceHistory: [] },
  { symbol: "DAX", name: "DAX", price: 0, changePercent: 0, priceHistory: [] },
  { symbol: "NIKKEI225", name: "Nikkei 225", price: 0, changePercent: 0, priceHistory: [] },
];

function useLandingMarketData(endpoint: string, initialMarkets: LandingMarketData[]) {
  const [markets, setMarkets] = useState<LandingMarketData[]>(() =>
    initialMarkets.map((market) => ({ ...market, priceHistory: [] })),
  );

  const historyRef = useRef<Record<string, number[]>>(
    Object.fromEntries(initialMarkets.map(({ symbol }) => [symbol, []])) as Record<string, number[]>,
  );
  
  const lastApiPrices = useRef<Record<string, { price: number; changePercent: number }>>({});

  useEffect(() => {
    // Fetch real prices from API with timeout
    const fetchRealPrices = async () => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        
        const response = await fetch(endpoint, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) return;
        
        const result = await response.json();
        
        if (result.prices && !result.fallback) {
          setMarkets(prev => prev.map(m => {
            const apiPrice = result.prices.find((p: any) => p.symbol === m.symbol);
            if (apiPrice) {
              lastApiPrices.current[m.symbol] = {
                price: apiPrice.price,
                changePercent: apiPrice.changePercent,
              };
              
              if (historyRef.current[m.symbol].length === 0) {
                const history: number[] = [];
                let price = apiPrice.price * 0.998;
                for (let i = 0; i < 20; i++) {
                  price = price + (Math.random() - 0.45) * price * 0.001;
                  history.push(price);
                }
                historyRef.current[m.symbol] = history;
              }
              
              historyRef.current[m.symbol] = [...historyRef.current[m.symbol].slice(-19), apiPrice.price];
              
              return {
                ...m,
                price: apiPrice.price,
                changePercent: apiPrice.changePercent,
                priceHistory: [...historyRef.current[m.symbol]]
              };
            }
            return m;
          }));
        }
      } catch (error) {
        // Silent fail - keep last known prices
      }
    };

    // Initial fetch with multiple retries
    fetchRealPrices();
    setTimeout(fetchRealPrices, 300);
    setTimeout(fetchRealPrices, 800);

    // Fetch from API every 1 second for real-time updates
    const apiInterval = setInterval(fetchRealPrices, 1000);

    return () => {
      clearInterval(apiInterval);
    };
  }, [endpoint]);

  return markets;
}

function generateSparklinePath(prices: number[]): string {
  if (prices.length < 2) return "M0,25 L120,25";
  
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  
  const points = prices.map((price, i) => {
    const x = (i / (prices.length - 1)) * 120;
    const y = 45 - ((price - min) / range) * 40;
    return `${x},${y}`;
  });
  
  return `M${points.join(' L')}`;
}

export default function Landing() {
  const [isIpBlocked, setIsIpBlocked] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showPendingApprovalModal, setShowPendingApprovalModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showCustomerServiceModal, setShowCustomerServiceModal] = useState(false);
  const [showAnnouncementsModal, setShowAnnouncementsModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // 입금 모달
  const [showDepositPageModal, setShowDepositPageModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositSenderName, setDepositSenderName] = useState('');
  const [depositSubmitting, setDepositSubmitting] = useState(false);
  // 출금 모달
  const [showWithdrawalPageModal, setShowWithdrawalPageModal] = useState(false);
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalSubmitting, setWithdrawalSubmitting] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginErrorMessage, setLoginErrorMessage] = useState("");
  
  // Register form state
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState<Date | undefined>(undefined);
  const [regBirthDate, setRegBirthDate] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [address, setAddress] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [registerErrorMessage, setRegisterErrorMessage] = useState("");
  const [usernameChecked, setUsernameChecked] = useState(false);
  const [usernameCheckMessage, setUsernameCheckMessage] = useState("");
  const [usernameAvailable, setUsernameAvailable] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  
  // My Page state
  const [showMyPageModal, setShowMyPageModal] = useState(false);
  const [myPageNewPassword, setMyPageNewPassword] = useState("");
  const [myPageConfirmPassword, setMyPageConfirmPassword] = useState("");
  const [myPageBankName, setMyPageBankName] = useState("");
  const [myPageAccountNumber, setMyPageAccountNumber] = useState("");
  const [myPageAccountHolder, setMyPageAccountHolder] = useState("");
  const [myPageSaving, setMyPageSaving] = useState(false);

  const [showInquiryFormModal, setShowInquiryFormModal] = useState(false);
  const [showMyInquiriesModal, setShowMyInquiriesModal] = useState(false);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [transactionFilter, setTransactionFilter] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [showWithdrawalSuccessModal, setShowWithdrawalSuccessModal] = useState(false);
  const [withdrawalSuccessAmount, setWithdrawalSuccessAmount] = useState('');
  const [showMessagesModal, setShowMessagesModal] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<{id: number; title: string; content: string; isRead: boolean; createdAt: string} | null>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<{id: number; title: string; content: string; isPinned: boolean; displayDate: string; createdAt: string} | null>(null);
  const [announcementPage, setAnnouncementPage] = useState(0);
  const [inquiryTitle, setInquiryTitle] = useState("");
  const [inquiryContent, setInquiryContent] = useState("");
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  
  const login = useLogin();
  const register = useRegister();
  const logout = useLogout();
  const queryClient = useQueryClient();
  const { data: user } = useAuth();
  const [, setLocation] = useLocation();
  const marketData = useLandingMarketData('/api/market/prices', TRADING_MARKETS);
  const overviewData = useLandingMarketData('/api/market/overview', MARKET_OVERVIEW_MARKETS);

  // 입금신청 "보내시는 분" 자동 세팅
  // IP 차단 여부 확인 (페이지 최초 로드 시)
  useEffect(() => {
    fetch('/api/blocked-ip-check')
      .then(res => res.json())
      .then(data => { if (data.blocked) setIsIpBlocked(true); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const autoName = user?.name || user?.accountHolder || '';
    if (autoName) {
      setDepositSenderName(autoName);
    }
  }, [user?.name, user?.accountHolder]);

  // URL ?tab= 파라미터로 모달 자동 오픈 (트레이딩 페이지에서 넘어올 때)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (!tab) return;
    // 파라미터 제거
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    window.history.replaceState({}, '', url.toString());
    const open = () => {
      if (tab === 'history') setShowHistoryModal(true);
      else if (tab === 'deposit') { setDepositAmount(''); setShowDepositPageModal(true); }
      else if (tab === 'withdraw') { if ((user as any)?.isBettingBlocked) { toast.error("거래정지 해제 이후 다시 시도해 주세요."); return; } setWithdrawalAmount(''); setShowWithdrawalPageModal(true); }
      else if (tab === 'notice') setShowAnnouncementsModal(true);
      else if (tab === 'cs') setShowCustomerServiceModal(true);
      else if (tab === 'messages') setShowMessagesModal(true);
    };
    // user 로드 후 열기
    if (user !== undefined) open();
  }, [user]);

  // Fetch user balance and bet history if logged in
  const { data: balanceData, refetch: refetchBalance } = useQuery({
    queryKey: ["/api/user/balance"],
    queryFn: async () => {
      const res = await fetch("/api/user/balance");
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!user,
    refetchInterval: 3000,
  });

  const { data: betHistory } = useQuery({
    queryKey: ["/api/bets/history"],
    queryFn: async () => {
      const res = await fetch("/api/bets/history");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
    refetchInterval: 3000,
  });

  // Fetch telegram link
  const { data: telegramData } = useQuery({
    queryKey: ["/api/settings/telegram"],
    queryFn: async () => {
      const res = await fetch("/api/settings/telegram");
      if (!res.ok) return { telegramLink: "" };
      return res.json();
    },
  });

  // Fetch kakao link
  const { data: kakaoData } = useQuery({
    queryKey: ["/api/settings/kakao"],
    queryFn: async () => {
      const res = await fetch("/api/settings/kakao");
      if (!res.ok) return { kakaoLink: "" };
      return res.json();
    },
  });

  // Fetch deposit notice
  const { data: depositNoticeData } = useQuery({
    queryKey: ["/api/settings/deposit-notice"],
    queryFn: async () => {
      const res = await fetch("/api/settings/deposit-notice");
      if (!res.ok) return { depositNotice: "" };
      return res.json();
    },
  });

  // Fetch public announcements
  const { data: announcements = [] } = useQuery<{id: number; title: string; content: string; isPinned: boolean; displayDate: string; createdAt: string}[]>({
    queryKey: ["/api/announcements"],
    queryFn: async () => {
      const res = await fetch("/api/announcements");
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30000, // 30초마다 자동 갱신
    staleTime: 0,
  });

  // Fetch user messages
  const { data: messages = [], refetch: refetchMessages } = useQuery<{id: number; title: string; content: string; isRead: boolean; createdAt: string}[]>({
    queryKey: ["/api/messages"],
    queryFn: async () => {
      const res = await fetch("/api/messages");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const handleOpenMessage = async (msg: {id: number; title: string; content: string; isRead: boolean; createdAt: string}) => {
    setSelectedMessage(msg);
    setShowMessagesModal(true);
    if (!msg.isRead) {
      await fetch(`/api/messages/${msg.id}/read`, { method: 'POST' });
      refetchMessages();
    }
  };

  // Fetch user inquiries
  const { data: myInquiries = [], refetch: refetchInquiries } = useQuery<{id: number; title: string; content: string; reply: string | null; status: string; createdAt: string; repliedAt: string | null}[]>({
    queryKey: ["/api/inquiries"],
    queryFn: async () => {
      const res = await fetch("/api/inquiries");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  // Fetch user transactions (입출금 내역)
  const { data: myTransactions = [], refetch: refetchTransactions } = useQuery<any[]>({
    queryKey: ["/api/transactions"],
    queryFn: async () => {
      const res = await fetch("/api/transactions");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
    staleTime: 0,
  });

  // 실시간 웹소켓: 고객센터 답변 알림 소리 + 쪽지/입출금 처리 알림
  useUserWebSocket(!!user, {
    onNewMessage: () => setShowMessagesModal(true),
    onInquiryReplied: () => setShowMyInquiriesModal(true),
    onTransactionProcessed: () => { refetchBalance(); refetchTransactions(); },
  });

  const handleTradeClick = () => {
    if (user) {
      // Redirect based on role
      if (user.role === 'admin') {
        setLocation("/admin");
      } else {
        setLocation("/trade");
      }
    } else {
      setShowLoginModal(true);
    }
  };

  const openMyPage = () => {
    if (!user) { setShowLoginModal(true); return; }
    setMyPageNewPassword("");
    setMyPageConfirmPassword("");
    setMyPageBankName((user as any).bankName || "");
    setMyPageAccountNumber((user as any).accountNumber || "");
    setMyPageAccountHolder((user as any).accountHolder || "");
    setShowMyPageModal(true);
  };

  const handleMyPageSave = async () => {
    if (myPageNewPassword || myPageConfirmPassword) {
      if (myPageNewPassword.length < 4) {
        toast.error("비밀번호는 4자 이상이어야 합니다");
        return;
      }
      if (myPageNewPassword !== myPageConfirmPassword) {
        toast.error("비밀번호가 일치하지 않습니다");
        return;
      }
    }
    if (!myPageBankName || !myPageAccountNumber || !myPageAccountHolder) {
      toast.error("출금 계좌 정보를 모두 입력해주세요");
      return;
    }
    setMyPageSaving(true);
    try {
      if (myPageNewPassword) {
        const pwRes = await fetch("/api/user/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword: myPageNewPassword, confirmPassword: myPageConfirmPassword }),
        });
        if (!pwRes.ok) {
          const err = await pwRes.json();
          toast.error(err.error || "비밀번호 변경 실패");
          setMyPageSaving(false);
          return;
        }
      }
      const bankRes = await fetch("/api/user/bank", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankName: myPageBankName, accountNumber: myPageAccountNumber, accountHolder: myPageAccountHolder }),
      });
      if (!bankRes.ok) {
        const err = await bankRes.json();
        toast.error(err.error || "계좌 정보 변경 실패");
        setMyPageSaving(false);
        return;
      }
      toast.success("저장되었습니다");
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setShowMyPageModal(false);
    } catch {
      toast.error("저장 중 오류가 발생했습니다");
    } finally {
      setMyPageSaving(false);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate({ username, password }, {
      onSuccess: () => {
        setShowLoginModal(false);
        setUsername("");
        setPassword("");
      },
      onError: (error: Error) => {
        const msg = error.message || "아이디 또는 비밀번호가 일치하지 않습니다";
        // Show dedicated pending-approval dialog instead of generic error
        if (msg.includes("승인 대기") || msg.includes("pending")) {
          setShowLoginModal(false);
          setShowPendingApprovalModal(true);
        } else {
          setLoginErrorMessage(msg);
        }
      }
    });
  };

  const handleCheckUsername = async () => {
    if (regUsername.length < 3) {
      setUsernameCheckMessage("아이디는 3자 이상이어야 합니다");
      setUsernameAvailable(false);
      setUsernameChecked(true);
      return;
    }
    setCheckingUsername(true);
    try {
      const res = await fetch("/api/auth/check-username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: regUsername }),
      });
      const data = await res.json();
      setUsernameAvailable(data.available);
      setUsernameCheckMessage(data.available ? data.message : data.error);
      setUsernameChecked(true);
    } catch {
      setUsernameCheckMessage("중복확인에 실패했습니다");
      setUsernameAvailable(false);
      setUsernameChecked(true);
    } finally {
      setCheckingUsername(false);
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterErrorMessage("");
    
    if (regUsername.length < 3) {
      setRegisterErrorMessage("아이디는 3자 이상이어야 합니다");
      return;
    }
    if (!usernameChecked || !usernameAvailable) {
      setRegisterErrorMessage("아이디 중복확인을 해주세요");
      return;
    }
    if (regPassword.length < 4) {
      setRegisterErrorMessage("비밀번호는 4자 이상이어야 합니다");
      return;
    }
    if (regPassword !== confirmPassword) {
      setRegisterErrorMessage("비밀번호가 일치하지 않습니다");
      return;
    }
    if (!name) {
      setRegisterErrorMessage("이름을 입력해주세요");
      return;
    }
    if (!phone || phone.length < 10) {
      setRegisterErrorMessage("올바른 휴대폰 번호를 입력해주세요");
      return;
    }
    if (!regBirthDate || regBirthDate.replace(/\D/g, '').length !== 6) {
      setRegisterErrorMessage("생년월일을 6자리로 입력해주세요 (예: 901231)");
      return;
    }
    if (!address.trim()) {
      setRegisterErrorMessage("주소지를 입력해주세요");
      return;
    }
    if (address.trim().length > 200) {
      setRegisterErrorMessage("주소지는 200자 이내로 입력해주세요");
      return;
    }
    if (!bankName) {
      setRegisterErrorMessage("은행을 선택해주세요");
      return;
    }
    if (!accountHolder) {
      setRegisterErrorMessage("예금주를 입력해주세요");
      return;
    }
    if (!accountNumber) {
      setRegisterErrorMessage("계좌번호를 입력해주세요");
      return;
    }
    
    register.mutate({ 
      username: regUsername, 
      password: regPassword, 
      name, 
      phone,
      birthDate: regBirthDate,
      region: address.trim(),
      branchCode,
      bankName, 
      accountHolder, 
      accountNumber,
    }, {
      onSuccess: () => {
        setRegisterErrorMessage("");
        setShowRegisterModal(false);
        setRegUsername("");
        setRegPassword("");
        setConfirmPassword("");
        setName("");
        setPhone("");
        setRegBirthDate("");
        setBirthDate(undefined);
        setAddress("");
        setBranchCode("");
        setBankName("");
        setAccountHolder("");
        setAccountNumber("");
        setUsernameChecked(false);
        setUsernameCheckMessage("");
        setUsernameAvailable(false);
        // Show dedicated pending-approval modal
        setShowPendingApprovalModal(true);
      },
      onError: (error: Error) => {
        setRegisterErrorMessage(error.message);
      }
    });
  };

  if (isIpBlocked) {
    return (
      <div className="min-h-screen bg-[#F7F6FD] flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-6 max-w-md">
          <div className="w-20 h-20 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
            <svg className="w-10 h-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">접근이 차단되었습니다</h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            해당 IP 주소는 관리자에 의해 차단되었습니다.<br />
            문의사항이 있으시면 고객센터로 연락해 주세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#03070D] text-white">
      {/* Header */}
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-white/10 bg-transparent">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 md:h-[4.5rem] md:px-6">
          {/* Logo */}
          <div className="flex items-center gap-3 md:gap-5 min-w-0">
            <Link href="/" data-testid="link-logo" className="flex items-center shrink-0">
              <img src="/multibank-group-logo.png" alt="MultiBank Group" className="h-8 w-auto object-contain md:h-10 lg:h-11" />
            </Link>
            
            {/* Desktop Navigation */}
            <nav className="ml-4 hidden items-center gap-5 md:flex lg:ml-8 lg:gap-7">
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]" data-testid="nav-options-trading">
                  옵션거래
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-white border-black/10">
                  {CRYPTO_ASSETS.map((stock) => (
                    <DropdownMenuItem 
                      key={stock.symbol}
                      className="text-gray-700 hover:text-[#1F65FF] hover:bg-[#2E88FF]/10 cursor-pointer"
                      onClick={() => {
                        if (user) {
                          setLocation("/trade");
                        } else {
                          setShowLoginModal(true);
                        }
                      }}
                    >
                      <span className="font-medium text-[#126BFF] mr-2">{stock.symbol}</span>
                      {stock.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <button 
                onClick={() => {
                  if (user) {
                    setShowHistoryModal(true);
                  } else {
                    setShowLoginModal(true);
                  }
                }}
                className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]" 
                data-testid="nav-trade-history"
              >
                거래내역
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]" data-testid="nav-deposit-withdrawal">
                  입출금
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-white border-black/10">
                  <DropdownMenuItem
                    className="cursor-pointer text-gray-700 hover:bg-[#2E88FF]/10 hover:text-[#1F65FF]"
                    data-testid="nav-deposit"
                    onClick={() => {
                      if (!user) { setShowLoginModal(true); return; }
                      if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); return; }
                      setDepositAmount('');
                      setDepositSenderName(user?.name || user?.accountHolder || '');
                      setShowDepositPageModal(true);
                    }}
                  >
                    입금신청
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-gray-700 hover:bg-[#2E88FF]/10 hover:text-[#1F65FF]"
                    data-testid="nav-withdrawal"
                    onClick={() => {
                      if (!user) { setShowLoginModal(true); return; }
                      if ((user as any)?.isBettingBlocked) { toast.error("거래정지 해제 이후 다시 시도해 주세요."); return; }
                      if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); return; }
                      setWithdrawalAmount('');
                      setShowWithdrawalPageModal(true);
                    }}
                  >
                    출금신청
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <button 
                onClick={() => setShowAnnouncementsModal(true)}
                className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]" 
                data-testid="nav-announcements"
              >
                공지
              </button>
              <button 
                onClick={() => setShowCustomerServiceModal(true)}
                className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]" 
                data-testid="nav-customer-service"
              >
                고객센터
              </button>
              <button 
                onClick={() => document.getElementById('market-overview')?.scrollIntoView({ behavior: 'smooth' })}
                className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-[#46D4D0]"
                data-testid="nav-market-data"
              >
                시장데이터
              </button>
            </nav>
          </div>
          
          {/* Auth Buttons - Desktop */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                {/* Balance Display */}
                <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-none px-3 py-1.5">
                  <Wallet className="w-4 h-4 text-[#46D4D0]" />
                  <span className="text-white/55 text-xs">보유금액</span>
                  <span className="text-white font-bold text-sm" data-testid="text-header-balance">
                    {balanceData?.balance ? Math.floor(parseFloat(balanceData.balance)).toLocaleString() : '0'}원
                  </span>
                </div>
                
                {/* Deposit/Withdraw Buttons */}
                <div className="flex items-center gap-1">
                  <Button 
                    variant="ghost"
                    size="sm"
                    className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 text-xs px-2"
                    data-testid="button-header-deposit"
                    onClick={() => { 
                      if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); return; }
                      setDepositAmount(''); setDepositSenderName(user?.name || user?.accountHolder || ''); setShowDepositPageModal(true);
                    }}
                  >
                    입금
                  </Button>
                  <Button 
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600 hover:bg-red-50 text-xs px-2"
                    data-testid="button-header-withdraw"
                    onClick={() => { 
                      if ((user as any)?.isBettingBlocked) { toast.error("거래정지 해제 이후 다시 시도해 주세요."); return; }
                      if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); return; }
                      setWithdrawalAmount(''); setShowWithdrawalPageModal(true);
                    }}
                  >
                    출금
                  </Button>
                </div>

                <span className="text-gray-500 text-sm hidden lg:block">
                  {user.username}님
                </span>
                {user.role === 'admin' ? (
                  <Button 
                    className="rounded-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold shadow-[0_10px_30px_rgba(46,136,255,.22)] hover:brightness-105" 
                    data-testid="button-header-admin"
                    onClick={() => setLocation("/admin")}
                  >
                    관리자
                  </Button>
                ) : (
                  <Button 
                    className="rounded-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold shadow-[0_10px_30px_rgba(46,136,255,.22)] hover:brightness-105" 
                    data-testid="button-header-trade"
                    onClick={() => setLocation("/trade")}
                  >
                    거래하기
                  </Button>
                )}
                <Button 
                  variant="ghost" 
                    className="text-white/65 hover:text-white hover:bg-white/5 rounded-none" 
                  data-testid="button-header-logout"
                  onClick={() => logout.mutate()}
                >
                  로그아웃
                </Button>
              </>
            ) : (
              <>
                <Button 
                  variant="ghost" 
                    className="text-white/65 hover:text-white hover:bg-white/5 rounded-none" 
                  data-testid="button-header-login"
                  onClick={() => setShowLoginModal(true)}
                >
                  로그인
                </Button>
                <Button 
                    className="rounded-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold shadow-[0_10px_30px_rgba(46,136,255,.22)] hover:brightness-105" 
                  data-testid="button-header-register"
                  onClick={() => setShowRegisterModal(true)}
                >
                  회원가입
                </Button>
              </>
            )}
          </div>
          
          {/* Mobile Menu Button */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button className="md:hidden p-2 text-gray-500 hover:text-[#181A2A]">
                <Menu className="w-6 h-6" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="bg-white border-black/10 w-[280px]">
              <SheetHeader>
                <SheetTitle className="text-[#181A2A] text-left">메뉴</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-2 mt-6">
                {user && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#2E88FF]/20 bg-[#F2F7FF] px-3 py-2">
                    <Wallet className="w-4 h-4 text-[#2E88FF]" />
                    <span className="text-gray-500 text-xs">보유금액</span>
                    <span className="text-[#181A2A] font-bold text-sm">
                      {balanceData?.balance ? Math.floor(parseFloat(balanceData.balance)).toLocaleString() : '0'}원
                    </span>
                  </div>
                )}
                
                <button 
                  onClick={() => {
                    if (user) {
                      setLocation("/trade");
                    } else {
                      setShowLoginModal(true);
                    }
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  옵션거래
                </button>
                <button 
                  onClick={() => {
                    if (user) {
                      setShowHistoryModal(true);
                    } else {
                      setShowLoginModal(true);
                    }
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  거래내역
                </button>
                <button 
                  onClick={() => {
                    if (!user) { setShowLoginModal(true); setMobileMenuOpen(false); return; }
                    if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); setMobileMenuOpen(false); return; }
                    setDepositAmount(''); setDepositSenderName(user?.name || user?.accountHolder || ''); setShowDepositPageModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  입금신청
                </button>
                <button 
                  onClick={() => {
                    if (!user) { setShowLoginModal(true); setMobileMenuOpen(false); return; }
                    if ((user as any)?.isBettingBlocked) { toast.error("거래정지 해제 이후 다시 시도해 주세요."); setMobileMenuOpen(false); return; }
                    if (!isWithinOperatingHours()) { toast.error("입출금 신청은 오전 09:00 ~ 18:00 사이에만 가능합니다"); setMobileMenuOpen(false); return; }
                    setWithdrawalAmount(''); setShowWithdrawalPageModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  출금신청
                </button>
                <button 
                  onClick={() => {
                    setShowAnnouncementsModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  공지사항
                </button>
                {user && (
                  <button 
                    onClick={() => {
                      openMyPage();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                    data-testid="mobile-nav-mypage"
                  >
                    마이페이지
                  </button>
                )}
                <button 
                  onClick={() => {
                    setShowCustomerServiceModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  고객센터
                </button>
                <button 
                  onClick={() => {
                    if (user) {
                      setShowMessagesModal(true);
                    } else {
                      setShowLoginModal(true);
                    }
                    setMobileMenuOpen(false);
                  }}
                  className="w-full touch-manipulation border-b border-black/5 py-3 text-left text-gray-600 hover:text-[#1F65FF]"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  쪽지함
                </button>
                
                <div className="mt-4 flex flex-col gap-2">
                  {user ? (
                    <>
                      <p className="text-gray-500 text-sm mb-2">{user.username}님</p>
                      {user.role === 'admin' && (
                        <Button 
                          className="w-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold hover:opacity-90" 
                          onClick={() => { setLocation("/admin"); setMobileMenuOpen(false); }}
                        >
                          관리자
                        </Button>
                      )}
                      <Button 
                        className="w-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold hover:opacity-90" 
                        onClick={() => { setLocation("/trade"); setMobileMenuOpen(false); }}
                      >
                        거래하기
                      </Button>
                      <Button 
                        variant="outline" 
                        className="w-full border-black/10 text-gray-600 hover:text-[#181A2A]" 
                        onClick={() => { logout.mutate(); setMobileMenuOpen(false); }}
                      >
                        로그아웃
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button 
                        variant="outline" 
                        className="w-full border-black/10 text-gray-600 hover:text-[#181A2A]" 
                        onClick={() => { setShowLoginModal(true); setMobileMenuOpen(false); }}
                      >
                        로그인
                      </Button>
                      <Button 
                        className="w-full bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-white font-semibold hover:opacity-90" 
                        onClick={() => { setShowRegisterModal(true); setMobileMenuOpen(false); }}
                      >
                        회원가입
                      </Button>
                    </>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

        <main className="bg-[#03070D]">
          <section className="relative isolate flex min-h-screen overflow-hidden">
            <img
              src="/multibank-hero-original.webp"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-[1.01] object-cover object-center"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,7,13,.82)_0%,rgba(5,13,27,.56)_38%,rgba(3,7,13,.05)_68%,rgba(3,7,13,.52)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_32%,rgba(18,107,255,.17),transparent_38%)]" />
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#03070D]/90 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#03070D]/80 to-transparent" />

            <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pb-6 pt-8 md:px-10 md:pb-8 md:pt-10">
              <div className="flex flex-1 items-center justify-center pb-6 pt-20 text-center sm:pb-8 sm:pt-20 md:pb-10 md:pt-20">
                <div className="mx-auto max-w-5xl">
                  <h1
                    className="text-balance text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl md:text-[58px]"
                    data-testid="text-hero-title"
                  >
                    MultiBank{" "}
                    <span className="bg-gradient-to-r from-[#377DFF] via-[#1F65FF] to-[#2DD2DC] bg-clip-text text-transparent">
                      Global Markets
                    </span>
                    {" "}Trading
                  </h1>
                  <p className="mx-auto mt-6 max-w-2xl text-sm font-semibold leading-6 text-white md:mt-7 md:text-lg md:leading-7">
                    Trade with the World's Largest and Most Regulated
                    <br />Financial Derivatives Institution
                  </p>

                  <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row md:mt-[70px]">
                    <Button
                      className="h-[50px] min-w-[245px] rounded-none border border-[#4D9AFF] bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] px-8 text-sm font-semibold text-white shadow-[0_9px_28px_rgba(46,128,255,.2)] transition-all hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_12px_34px_rgba(46,128,255,.34)]"
                      data-testid="button-trade"
                      onClick={handleTradeClick}
                    >
                      지금 거래하기
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-[50px] min-w-[245px] rounded-none border border-[#3476C8] bg-[#05142B]/40 px-8 text-sm font-semibold text-[#DBEAFF] shadow-[inset_0_0_0_1px_rgba(60,119,212,.08)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#48C6DD] hover:bg-[#143C6E]/35 hover:text-white"
                      data-testid="button-register-hero"
                      onClick={() => setShowRegisterModal(true)}
                    >
                      무료로 시작하기
                    </Button>
                  </div>
                </div>
              </div>

             <div className="grid overflow-hidden rounded-[1.75rem] border border-white/15 bg-[#071525]/62 text-center shadow-[0_18px_60px_rgba(0,0,0,.22)] backdrop-blur-md sm:grid-cols-3">
                <div className="flex items-center justify-center gap-2 border-b border-white/10 px-4 py-3.5 sm:border-b-0 sm:border-r">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                  <span className="font-mono text-[10px] tracking-[0.13em] text-white/70">실시간 시장 데이터</span>
                </div>
                <div className="border-b border-white/10 px-4 py-3.5 font-mono text-[10px] tracking-[0.13em] text-white/70 sm:border-b-0 sm:border-r">
                  글로벌 핵심 종목 5개
                </div>
                <div className="px-4 py-3.5 font-mono text-[10px] tracking-[0.13em] text-white/70">
                  안전한 거래 환경
                </div>
              </div>
            </div>
          </section>

        <section id="market-overview" className="relative overflow-hidden bg-[#03070D] pb-24 pt-20 md:pb-32 md:pt-28">
          <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(46,136,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(46,136,255,.07)_1px,transparent_1px)] [background-size:88px_88px]" />
          <div className="relative">
            <div className="mx-auto max-w-3xl px-5 text-center">
              <h2 className="flex justify-center">
                <img src="/multibank-group-logo.png" alt="MultiBank Group" className="h-14 w-auto object-contain sm:h-16 md:h-20" />
              </h2>
              <p className="mx-auto mt-6 max-w-2xl text-sm font-medium leading-7 text-white/65 md:text-base">
                세계 주요 지수의 실시간 흐름을 하나의 플랫폼에서 확인하고,
                <br className="hidden sm:block" /> 원하는 시장의 3분·5분 거래를 시작하세요.
              </p>
            </div>

            <div className="group/marquee relative mt-14 overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#03070D] to-transparent md:w-32" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#03070D] to-transparent md:w-32" />
              <div className="flex w-max animate-[market-marquee_34s_linear_infinite] gap-4 group-hover/marquee:[animation-play-state:paused]">
                {[...overviewData, ...overviewData].map((item, index) => {
                  const positive = item.changePercent >= 0;
                  return (
                    <article
                      key={`${item.symbol}-${index}`}
                      className="flex min-h-[300px] w-[285px] shrink-0 flex-col justify-between rounded-[1.35rem] border border-white/10 bg-[linear-gradient(145deg,rgba(12,30,58,.98),rgba(6,18,38,.98))] p-6 text-left shadow-[0_22px_60px_rgba(0,0,0,.28)] transition-all duration-300 hover:-translate-y-1 hover:border-[#46D4D0]/45 sm:w-[310px] md:min-h-[320px] md:w-[340px] md:p-7"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-mono text-[10px] tracking-[0.14em] text-white/38">GLOBAL INDEX</p>
                            <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-white">{item.name}</h3>
                            <p className="mt-1 font-mono text-xs text-white/40">{item.symbol}</p>
                          </div>
                          <span className={`rounded-full border px-3 py-1 font-mono text-[10px] ${positive ? "border-[#46D4D0]/35 bg-[#46D4D0]/10 text-[#46D4D0]" : "border-[#126BFF]/35 bg-[#126BFF]/10 text-[#5C9CFF]"}`}>
                            {positive ? "+" : ""}{item.changePercent.toFixed(2)}%
                          </span>
                        </div>
                        <p className="mt-10 font-mono text-3xl tracking-[-0.03em] text-white">
                          {item.price.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="mt-2 text-xs leading-5 text-white/42">실시간 시장 흐름을 확인하고 원하는 거래 시간을 선택하세요.</p>
                      </div>
                      <Button
                        onClick={handleTradeClick}
                        className="mt-8 h-11 w-fit rounded-none border border-[#4D9AFF] bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] px-6 text-xs font-semibold text-white shadow-[0_9px_28px_rgba(46,128,255,.18)] hover:brightness-110"
                      >
                        거래 시작
                        <ChevronRight className="ml-2 h-4 w-4" />
                      </Button>
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="mx-auto mt-8 flex max-w-7xl items-center justify-between px-5 font-mono text-[9px] tracking-[0.14em] text-white/30 md:px-6">
              <span>LIVE INDICATIVE PRICES · KRW</span>
              <span className="hidden sm:block">HOVER TO PAUSE · SELECT TO TRADE</span>
            </div>

            <div className="relative mx-auto max-w-7xl px-4 md:px-6">
            <section className="mt-28">
              <div className="text-center">
                <h2 className="text-2xl font-semibold tracking-[-0.03em] text-white md:text-3xl">MultiBank Group의 글로벌 거래 서비스를 만나보세요</h2>
                <p className="mt-4 text-sm leading-7 text-white/55">실시간 시장 데이터와 투명한 정산 시스템으로 더 빠르고 안정적인 거래 환경을 제공합니다.</p>
              </div>
              <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    icon: TrendingUp,
                    title: "실시간 글로벌 시세",
                    description: "세계 주요 지수의 움직임을 실시간으로 확인하세요.",
                    points: ["6개 글로벌 핵심 지수 제공", "실시간 가격과 변동률 확인", "시장별 거래 화면 즉시 연결"],
                    accent: "#397BFF",
                  },
                  {
                    icon: Zap,
                    title: "3분·5분 간편 거래",
                    description: "원하는 시장과 거래 시간을 선택해 빠르게 참여하세요.",
                    points: ["간편한 상승·하락 선택", "명확한 거래 시간 표시", "빠른 주문 접수와 결과 확인"],
                    accent: "#FF9C42",
                  },
                  {
                    icon: Award,
                    title: "투명한 정산 시스템",
                    description: "명확한 기준 가격을 바탕으로 거래 결과를 정산합니다.",
                    points: ["스트라이크 가격 명확히 표시", "거래 종료 후 신속한 정산", "거래 내역과 결과 상시 확인"],
                    accent: "#A6E34B",
                  },
                  {
                    icon: Shield,
                    title: "안전한 자산 관리",
                    description: "안정적인 보안 환경에서 회원님의 거래를 보호합니다.",
                    points: ["안전한 회원 인증 환경", "입출금 내역 체계적 관리", "24시간 거래 서비스 운영"],
                    accent: "#46D4D0",
                  },
                ].map((feature, index) => (
                  <article
                    key={feature.title}
                    className="group relative flex min-h-[430px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,rgba(14,30,65,.96),rgba(7,17,39,.98))] p-6 shadow-[0_20px_55px_rgba(0,0,0,.2)] transition-all duration-300 hover:-translate-y-1 hover:border-white/20"
                    data-testid={`card-feature-${index}`}
                  >
                    <div className={`flex h-12 w-12 items-center justify-center ${index < 4 ? "" : "rounded-xl border border-white/10 bg-[#2E88FF]/10"}`}>
                      {index < 4 ? (
                        <img
                          src={
                            index === 0
                              ? "/realtime-wifi-icon.png"
                              : index === 1
                                ? "/quick-trade-check-icon.png"
                                : index === 2
                                  ? "/settlement-dollar-icon.png"
                                  : "/asset-security-locker-icon.png"
                          }
                          alt=""
                          aria-hidden="true"
                          className="h-12 w-12 object-contain"
                        />
                      ) : (
                        <feature.icon className="h-6 w-6 text-[#46D4D0]" />
                      )}
                    </div>
                    <h3 className="mt-6 text-center text-xl font-semibold leading-7 text-[#5C9CFF]">{feature.title}</h3>
                    <p className="mt-3 text-center text-xs leading-5 text-white/58">{feature.description}</p>
                    <div className="mt-7 space-y-4">
                      {feature.points.map((point) => (
                        <div key={point} className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                            <span className="h-3 w-[2px] rounded-full bg-[#397BFF]" />
                            <span className="ml-[2px] h-4 w-[2px] rounded-full bg-[#46D4D0]" />
                            <span className="ml-[2px] h-2 w-[2px] rounded-full bg-[#5C9CFF]" />
                          </span>
                          <p className="text-xs leading-5 text-white/68">{point}</p>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={handleTradeClick}
                      className="mt-auto h-11 w-full rounded-full border border-white/15 bg-gradient-to-r from-[#397BFF] via-[#2E88FF] to-[#46D4D0] text-sm font-semibold text-white shadow-[0_10px_25px_rgba(46,136,255,.18)] hover:brightness-110"
                    >
                      거래 시작
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                    <span className="absolute inset-x-1 bottom-0 h-[2px] rounded-full" style={{ backgroundColor: feature.accent }} />
                  </article>
                ))}
              </div>
            </section>
            <section className="mt-28 grid gap-5 lg:grid-cols-2">
              <div className="flex min-h-[580px] flex-col rounded-[1.75rem] border border-white/10 bg-[linear-gradient(145deg,rgba(10,24,46,.98),rgba(5,15,31,.98))] p-6 shadow-[0_24px_70px_rgba(0,0,0,.2)] md:p-9">
                <div className="text-center">
                  <h2 className="bg-gradient-to-r from-[#397BFF] to-[#46D4D0] bg-clip-text text-3xl font-semibold tracking-[-0.03em] text-transparent">새로운 소식</h2>
                  <p className="mt-2 text-sm font-semibold text-white/85">공지사항 &amp; 투자정보</p>
                </div>
                <p className="mt-7 text-sm leading-6 text-white/50">MultiBank Group의 주요 공지와 거래 관련 최신 안내를 확인하세요.</p>

                {(() => {
                  const fallbackNews = [
                    { id: -1, title: "글로벌 지수 거래 서비스 안내", content: "NASDAQ 100, S&P 500 등 주요 지수의 3분·5분 거래를 만나보세요.", displayDate: "TRADING GUIDE" },
                    { id: -2, title: "안전하고 투명한 거래 환경", content: "실시간 시세와 명확한 기준 가격을 바탕으로 거래 결과를 확인하세요.", displayDate: "SERVICE GUIDE" },
                  ];
                  const pageCount = Math.max(1, Math.ceil(announcements.length / 2));
                  const safePage = announcementPage % pageCount;
                  const newsItems = announcements.length > 0 ? announcements.slice(safePage * 2, safePage * 2 + 2) : fallbackNews;
                  return (
                    <>
                      <div className="mt-7 grid flex-1 gap-3 sm:grid-cols-2">
                        {newsItems.map((announcement) => (
                          <button
                            key={announcement.id}
                            onClick={() => {
                              if (announcement.id > 0) setSelectedAnnouncement(announcement as typeof selectedAnnouncement);
                              setShowAnnouncementsModal(true);
                            }}
                            className="group flex min-h-[275px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#071525] text-left transition-all hover:-translate-y-1 hover:border-[#397BFF]/55"
                          >
                            <div className="relative flex h-28 items-end overflow-hidden bg-[radial-gradient(circle_at_20%_20%,rgba(70,212,208,.28),transparent_42%),linear-gradient(135deg,#102d55,#08162a)] p-5">
                              <div className="absolute right-4 top-4 h-16 w-16 rounded-full border border-[#46D4D0]/20" />
                              <div className="absolute right-8 top-8 h-8 w-8 rounded-full border border-[#397BFF]/35" />
                              <p className="relative font-mono text-[9px] tracking-[0.15em] text-[#46D4D0]">{announcement.displayDate || "LATEST UPDATE"}</p>
                            </div>
                            <div className="flex flex-1 flex-col p-5">
                              <h3 className="line-clamp-2 text-sm font-semibold leading-6 text-white">{announcement.title}</h3>
                              <p className="mt-3 line-clamp-3 text-xs leading-5 text-white/42">{announcement.content}</p>
                              <span className="mt-auto pt-5 text-xs font-medium text-[#4D9AFF] transition-colors group-hover:text-[#46D4D0]">자세히 보기 ↗</span>
                            </div>
                          </button>
                        ))}
                      </div>
                      <div className="mt-5 flex items-center justify-between">
                        <div className="flex gap-1.5">
                          {Array.from({ length: Math.min(pageCount, 6) }).map((_, index) => (
                            <span key={index} className={`h-1 rounded-full ${index === safePage ? "w-5 bg-gradient-to-r from-[#397BFF] to-[#46D4D0]" : "w-1.5 bg-white/25"}`} />
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button aria-label="이전 공지" onClick={() => setAnnouncementPage((page) => (page - 1 + pageCount) % pageCount)} className="flex h-8 w-8 items-center justify-center rounded-full border border-[#397BFF]/55 text-[#5C9CFF] hover:border-[#46D4D0] hover:text-[#46D4D0]"><ChevronLeft className="h-4 w-4" /></button>
                          <button aria-label="다음 공지" onClick={() => setAnnouncementPage((page) => (page + 1) % pageCount)} className="flex h-8 w-8 items-center justify-center rounded-full border border-[#397BFF]/55 text-[#5C9CFF] hover:border-[#46D4D0] hover:text-[#46D4D0]"><ChevronRight className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </>
                  );
                })()}

                <Button variant="ghost" onClick={() => setShowAnnouncementsModal(true)} className="mt-6 h-11 w-fit rounded-full border border-[#397BFF]/60 px-5 text-sm text-[#5C9CFF] hover:border-[#46D4D0] hover:bg-[#46D4D0]/10 hover:text-[#46D4D0]">전체 공지 보기<ChevronRight className="ml-2 h-4 w-4" /></Button>
              </div>

              <div className="flex min-h-[580px] flex-col rounded-[1.75rem] border border-white/10 bg-[linear-gradient(145deg,rgba(10,24,46,.98),rgba(5,15,31,.98))] p-6 shadow-[0_24px_70px_rgba(0,0,0,.2)] md:p-9">
                <div className="text-center">
                  <h2 className="bg-gradient-to-r from-[#397BFF] to-[#46D4D0] bg-clip-text text-3xl font-semibold tracking-[-0.03em] text-transparent">거래 환경</h2>
                  <p className="mt-2 text-sm font-semibold text-white/85">빠르고 투명한 글로벌 지수 거래</p>
                </div>
                <p className="mt-7 text-sm leading-6 text-white/50">6개 글로벌 핵심 지수의 실시간 흐름을 확인하고 원하는 시간에 거래하세요.</p>
                <div className="mt-8 space-y-4">
                  {[
                    { icon: TrendingUp, color: "#46D4D0", title: "실시간 글로벌 시세", description: "NASDAQ 100, S&P 500 등 주요 시장의 움직임을 실시간으로 제공합니다." },
                    { icon: Award, color: "#397BFF", title: "투명한 거래 정산", description: "명확한 기준 가격과 거래 결과를 빠르고 투명하게 확인할 수 있습니다." },
                    { icon: Shield, color: "#8B7CFF", title: "안전한 자산 관리", description: "안정적인 시스템과 보안 환경으로 회원님의 거래와 자산을 보호합니다." },
                  ].map((item) => (
                    <div key={item.title} className="relative flex min-h-[104px] items-center overflow-hidden rounded-2xl border border-white/10 bg-[#071525]/90 px-5 py-4 pl-7">
                      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: item.color }} />
                      <div className="mr-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[.04]">
                        <item.icon className="h-5 w-5" style={{ color: item.color }} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#5C9CFF]">{item.title}</h3>
                        <p className="mt-1.5 text-xs leading-5 text-white/42">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Button variant="ghost" onClick={handleTradeClick} className="mt-auto h-11 w-fit rounded-full border border-[#397BFF]/60 px-5 text-sm text-[#5C9CFF] hover:border-[#46D4D0] hover:bg-[#46D4D0]/10 hover:text-[#46D4D0]">거래 시작<ChevronRight className="ml-2 h-4 w-4" /></Button>
              </div>
            </section>
          </div>
          </div>
        </section>
        <footer className="border-t border-white/10 bg-[#050e1c] px-4 pb-8 pt-14 md:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-10 border-b border-white/10 pb-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
              <div><img src="/multibank-group-logo.png" alt="MultiBank Group" className="h-10 w-auto object-contain" /><p className="mt-5 max-w-xs text-sm leading-6 text-white/40">MULTI BANK GROUP / GLOBAL MULTI-ASSET TRADING</p></div>
              <div><p className="font-mono text-[10px] tracking-[0.16em] text-[#46D4D0]">MARKETS</p><div className="mt-5 space-y-3 text-sm text-white/50"><button onClick={handleTradeClick} className="block hover:text-white">옵션거래</button><button onClick={handleTradeClick} className="block hover:text-white">시장데이터</button><button onClick={() => setShowHistoryModal(true)} className="block hover:text-white">거래내역</button></div></div>
              <div><p className="font-mono text-[10px] tracking-[0.16em] text-[#46D4D0]">SUPPORT</p><div className="mt-5 space-y-3 text-sm text-white/50"><button onClick={() => setShowAnnouncementsModal(true)} className="block hover:text-white">공지사항</button><button onClick={() => setShowCustomerServiceModal(true)} className="block hover:text-white">고객센터</button><button onClick={() => setShowMessagesModal(true)} className="block hover:text-white">쪽지함</button></div></div>
              <div><p className="font-mono text-[10px] tracking-[0.16em] text-[#46D4D0]">ACCOUNT</p><div className="mt-5 space-y-3 text-sm text-white/50"><button onClick={() => setShowLoginModal(true)} className="block hover:text-white">로그인</button><button onClick={() => setShowRegisterModal(true)} className="block hover:text-white">회원가입</button><button onClick={handleTradeClick} className="block hover:text-white">거래 시작</button></div></div>
            </div>
            <div className="flex flex-col justify-between gap-3 pt-7 font-mono text-[10px] tracking-[0.12em] text-white/35 sm:flex-row"><span>MULTI BANK GROUP / GLOBAL MARKET ACCESS</span><span>© 2026 MULTI BANK GROUP. ALL RIGHTS RESERVED.</span></div>
          </div>
        </footer>
      </main>

      <div className="hidden">
      {/* Hero Section */}
      <section className="relative pt-28 pb-16 px-4 overflow-hidden bg-gradient-to-b from-[#F5F3FF] via-white to-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-[1.7fr_1fr] gap-5">
            {/* Main hero card */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4F3CC9] via-[#6D4FD9] to-[#8B5CF6] p-8 md:p-12 min-h-[420px] flex flex-col justify-between shadow-xl shadow-[#4F3CC9]/20">
              <div className="absolute -right-16 -bottom-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
              <div className="absolute right-10 top-10 w-40 h-40 rounded-full bg-white/5 blur-xl" />
              <div className="relative z-10">
                <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm text-white text-xs font-medium px-3 py-1.5 rounded-full mb-6">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  실시간 거래
                </div>
                <h1 className="text-3xl md:text-5xl font-bold text-white leading-tight mb-4" data-testid="text-hero-title">
                  글로벌 시장의 중심,<br />
                  <span className="bg-gradient-to-r from-white to-[#E4DBFF] bg-clip-text text-transparent">Multi Bank Group</span>에서 투자하세요
                </h1>
                <p className="text-white/80 text-sm md:text-base mb-8" data-testid="text-hero-description">
                  S&amp;P500 · 다우존스 · 달러지수 5분 거래
                </p>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-6">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      size="lg"
                      className="bg-white hover:bg-white/90 text-[#4F3CC9] font-bold px-8 rounded-xl"
                      data-testid="button-trade"
                      onClick={handleTradeClick}
                    >
                      지금 거래하기
                    </Button>
                    <Button
                      size="lg"
                      variant="ghost"
                      className="text-white hover:bg-white/10 font-medium px-4"
                      data-testid="button-hero-more"
                      onClick={() => setShowCustomerServiceModal(true)}
                    >
                      자세히 보기 →
                    </Button>
                  </div>
                  <p className="text-white/50 text-xs">SP500 · 실시간</p>
                </div>

                {/* Candlestick illustration */}
                <svg viewBox="0 0 220 70" className="hidden sm:block w-[200px] h-[64px] opacity-90">
                  {[
                    [10, 40, 55, 30, 45], [28, 30, 50, 22, 40], [46, 45, 60, 35, 50],
                    [64, 20, 40, 12, 32], [82, 32, 48, 24, 42], [100, 15, 35, 8, 28],
                    [118, 25, 42, 15, 35], [136, 8, 28, 2, 20], [154, 18, 32, 10, 26],
                    [172, 5, 24, -2, 15], [190, 10, 22, 2, 16],
                  ].map(([x, high, low, top, bottom], i) => (
                    <g key={i}>
                      <line x1={x} y1={high} x2={x} y2={low} stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.5" />
                      <rect x={x - 4} y={Math.min(top, bottom)} width="8" height={Math.max(2, Math.abs(bottom - top))} fill={i % 3 === 0 ? "#F97373" : "#ffffff"} rx="1" />
                    </g>
                  ))}
                  <path d="M10,42 L28,36 L46,48 L64,26 L82,38 L100,22 L118,30 L136,15 L154,22 L172,10 L190,14" stroke="#C4F5D6" strokeWidth="1.5" fill="none" opacity="0.7" />
                </svg>
              </div>
            </div>

            {/* Side stat cards */}
            <div className="flex flex-col gap-5">
              {marketData.slice(0, 2).map((item, idx) => {
                const isPositive = item.changePercent >= 0;
                const chartPath = generateSparklinePath(item.priceHistory);
                const priceDecimals = item.symbol === 'DXY' ? 4 : 2;
                const gradients = [
                  "from-[#9333EA] to-[#C084FC]",
                  "from-[#22D3EE] to-[#3B82F6]",
                ];
                return (
                  <div
                    key={item.symbol}
                    className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${gradients[idx]} p-6 flex-1 flex flex-col justify-between shadow-lg`}
                    data-testid={`card-hero-stat-${item.symbol}`}
                  >
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/10 blur-xl" />
                    <div className="relative z-10">
                      <p className="text-white/80 text-xs font-medium mb-2">· {item.name}</p>
                      <p className="text-white text-2xl md:text-3xl font-bold mb-1">
                        {item.price.toLocaleString('ko-KR', { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals })}
                      </p>
                      <p className="text-white/80 text-xs">{isPositive ? '+' : ''}{item.changePercent.toFixed(2)}% 실시간 변동</p>
                    </div>
                    <svg viewBox="0 0 120 30" className="relative z-10 w-full h-8 mt-3" preserveAspectRatio="none">
                      <path d={chartPath} fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Carousel dots (decorative) */}
          <div className="flex items-center justify-center gap-2 mt-8">
            <button className="w-1.5 h-1.5 rounded-full bg-black/20" aria-label="prev" />
            <span className="w-6 h-1.5 rounded-full bg-[#6D4FD9]" />
            <span className="w-1.5 h-1.5 rounded-full bg-black/20" />
            <span className="w-1.5 h-1.5 rounded-full bg-black/20" />
            <button className="w-1.5 h-1.5 rounded-full bg-black/20" aria-label="next" />
          </div>

          {/* Quick asset row */}
          <div className="grid sm:grid-cols-3 gap-4 mt-10">
            {marketData.map((item, index) => {
              const isPositive = item.changePercent >= 0;
              const priceDecimals = item.symbol === 'DXY' ? 4 : 2;
              const nameMap: Record<string, string> = { NASDAQ100: 'Nasdaq 100', SP500: 'S&P 500', HANGSENG: 'Hang Seng', KOSPI: 'KOSPI', DAX: 'DAX', NIKKEI225: 'Nikkei 225' };
              return (
                <div
                  key={item.symbol}
                  className="flex items-center justify-between bg-white border border-black/5 rounded-2xl px-5 py-4 shadow-sm hover:shadow-md transition-shadow"
                  data-testid={`card-market-${index}`}
                >
                  <div>
                    <p className="text-gray-400 text-xs font-medium mb-1">{item.symbol}</p>
                    <p className="text-lg font-bold text-[#181A2A]">
                      {item.price.toLocaleString('ko-KR', { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals })}
                    </p>
                    <p className="text-gray-400 text-xs">{nameMap[item.symbol]}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${isPositive ? 'bg-emerald-50 text-emerald-500' : 'bg-red-50 text-red-500'}`}>
                      {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                    </span>
                    <Button
                      size="sm"
                      className="bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white text-xs px-4 h-7 rounded-lg"
                      data-testid={`button-trade-${item.symbol}`}
                      onClick={handleTradeClick}
                    >
                      거래
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>


      {/* Notice & Insight Section */}
      <section className="py-20 px-4 bg-[#F7F6FD]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-[#6D4FD9] font-semibold text-sm mb-2 tracking-wide">01. NOTICE &amp; INSIGHT</p>
            <h2 className="text-2xl md:text-3xl font-bold text-[#181A2A]">공지사항 &amp; 투자정보</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            {/* Insight / Messages gradient card */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4F3CC9] to-[#8B5CF6] p-8 min-h-[380px] flex flex-col justify-between shadow-lg shadow-[#4F3CC9]/15">
              <div className="absolute -right-10 -bottom-10 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center mb-4">
                  <Mail className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">쪽지함</h3>
                {user && messages.filter(m => !m.isRead).length > 0 && (
                  <span className="inline-block px-2 py-0.5 bg-white/20 text-white text-xs rounded-full mb-3">
                    안읽은 쪽지 {messages.filter(m => !m.isRead).length}개
                  </span>
                )}
              </div>
              <div className="relative z-10 space-y-2 max-h-[220px] overflow-y-auto">
                {!user ? (
                  <div className="text-center py-6">
                    <p className="text-white/70 text-sm mb-3">로그인 후 쪽지를 확인하세요</p>
                    <Button 
                      size="sm" 
                      className="bg-white hover:bg-white/90 text-[#4F3CC9] font-semibold"
                      onClick={() => setShowLoginModal(true)}
                    >
                      로그인
                    </Button>
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-white/70 text-sm py-4 text-center">받은 쪽지가 없습니다</p>
                ) : (
                  messages.slice(0, 4).map((msg) => (
                    <button
                      key={msg.id}
                      onClick={() => handleOpenMessage(msg)}
                      className="w-full text-left p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
                      data-testid={`message-item-${msg.id}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {!msg.isRead && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                        <span className="font-medium text-sm line-clamp-1 text-white">{msg.title}</span>
                      </div>
                      <p className="text-white/70 text-xs line-clamp-2">{msg.content}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Announcements */}
            <div className="bg-white border border-black/5 rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-[#F5F3FF] rounded-xl flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-[#6D4FD9]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-[#181A2A]">공지사항</h3>
              </div>
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {announcements.length === 0 ? (
                  <p className="text-gray-400 text-sm py-4 text-center">등록된 공지사항이 없습니다</p>
                ) : (
                  announcements.slice(0, 5).map((ann) => (
                    <button
                      key={ann.id}
                      onClick={() => { setSelectedAnnouncement(ann); setShowAnnouncementsModal(true); }}
                      className="w-full text-left p-3 bg-[#F7F6FD] rounded-xl border border-black/5 hover:border-[#6D4FD9]/30 transition-colors cursor-pointer"
                      data-testid={`landing-announcement-${ann.id}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {ann.isPinned && <span className="text-[10px] px-1.5 py-0.5 bg-[#EDE9FE] text-[#6D4FD9] rounded">고정</span>}
                        <span className="text-[#181A2A] font-medium text-sm line-clamp-1">{ann.title}</span>
                      </div>
                      <p className="text-gray-500 text-xs line-clamp-2">{ann.content}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Investment Philosophy Section */}
      <section className="py-20 px-4 bg-gradient-to-b from-[#171238] to-[#0F0C28]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-[#A78BFA] font-medium mb-2">02. INVESTMENT PHILOSOPHY</p>
            <h2 className="text-3xl md:text-4xl font-bold text-white" data-testid="text-features-title">왜 Multi Bank Group인가?</h2>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: TrendingUp,
                title: "실시간 시세",
                description: "글로벌 지수의 가격 변동을 지연 없이 실시간으로 확인하세요."
              },
              {
                icon: Award,
                title: "투명한 정산",
                description: "명확한 기준의 스트라이크 가격으로 공정하게 정산됩니다."
              },
              {
                icon: Shield,
                title: "자산 보안",
                description: "은행급 보안 시스템으로 회원님의 자산을 안전하게 보호합니다."
              },
              {
                icon: Headphones,
                title: "24시간 운영",
                description: "연중무휴 24시간, 언제든 원하는 시간에 거래할 수 있습니다."
              }
            ].map((feature, index) => (
              <div 
                key={index}
                className="bg-white/5 border border-white/10 rounded-2xl p-7 hover:border-[#8B5CF6]/40 transition-all hover:-translate-y-1"
                data-testid={`card-feature-${index}`}
              >
                <div className="w-14 h-14 bg-gradient-to-br from-[#4F3CC9] to-[#8B5CF6] rounded-xl flex items-center justify-center mb-6">
                  <feature.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-lg font-bold mb-3 text-white">{feature.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-[#6D4FD9] font-medium mb-2">플랫폼 이용 후기</p>
            <h2 className="text-3xl md:text-4xl font-bold text-[#181A2A]" data-testid="text-reviews-title">고객리뷰</h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              "처음 보자마자 거래 플랫폼과 사랑에 빠졌습니다. 깔끔하고 간편한 디자인이 정말 마음에 들었거든요.",
              "이 플랫폼을 통해 옵션 거래에 대해 많은 것을 배웠어요. 이제 투자를 통해 수익을 올릴 수 있게 되었죠.",
              "지원팀 문의가 간단하고 쉽더라고요. 빠르게 문의 사항에 답변해 주시는 것에 놀랐습니다."
            ].map((review, index) => (
              <div 
                key={index}
                className="bg-[#F7F6FD] border border-black/5 rounded-2xl p-8"
                data-testid={`card-review-${index}`}
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#4F3CC9] to-[#8B5CF6] rounded-full" />
                  <div>
                    <p className="font-semibold text-[#181A2A]">투자자 {index + 1}</p>
                    <p className="text-sm text-gray-500">Premium 회원</p>
                  </div>
                </div>
                <p className="text-gray-600 leading-relaxed">"{review}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="py-16 px-4 bg-white border-t border-black/5">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: "12,400+명", label: "누적회원수" },
            { value: "3.2억원", label: "일평균거래량" },
            { value: "24/7", label: "서비스운영" },
            { value: "99.9%", label: "시스템가동률" },
          ].map((stat, i) => (
            <div key={i} data-testid={`stat-${i}`}>
              <p className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] bg-clip-text text-transparent mb-1">{stat.value}</p>
              <p className="text-gray-500 text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section - Only show for non-logged-in users */}
      {!user && (
        <section className="py-20 px-4 bg-[#F7F6FD]">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-[#181A2A]" data-testid="text-cta-title">
              Multi Bank Group에 가입하고<br />지금 바로 시작해보세요
            </h2>
            <p className="text-gray-500 text-lg mb-10">
              당신의 첫 투자,<br />
              믿을 수 있는 Multi Bank Group에서 시작하세요!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                size="lg" 
                variant="outline" 
                className="border-black/15 text-[#181A2A] hover:bg-black/5 px-10 py-6 text-lg rounded-lg"
                data-testid="button-login-cta"
                onClick={() => setShowLoginModal(true)}
              >
                로그인
              </Button>
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white font-bold px-10 py-6 text-lg rounded-lg"
                data-testid="button-register-cta"
                onClick={() => setShowRegisterModal(true)}
              >
                회원가입
              </Button>
            </div>
          </div>
        </section>
      )}

      </div>

      {/* Login Modal */}
      <Dialog open={showLoginModal} onOpenChange={setShowLoginModal}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">로그인</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-8 shadow-2xl">
              <button 
                onClick={() => setShowLoginModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
                data-testid="button-close-login-modal"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="mx-auto mb-4 flex w-fit items-center justify-center rounded-xl bg-[#071525] px-7 py-4">
                  <img src="/multibank-group-logo.png" alt="MultiBank Group" className="h-11 w-auto max-w-[240px] object-contain sm:h-12" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">로그인</h2>
                <p className="text-gray-500 text-sm">계정에 접속하여 거래를 시작하세요</p>
              </div>
              
              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm text-gray-600 font-medium">아이디</label>
                  <Input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="아이디를 입력하세요"
                    className="h-12 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 focus:ring-[#8B5CF6]/20 transition-all"
                    data-testid="input-modal-username"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-gray-600 font-medium">비밀번호</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="비밀번호를 입력하세요"
                    className="h-12 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 focus:ring-[#8B5CF6]/20 transition-all"
                    data-testid="input-modal-password"
                    required
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-[#4F3CC9] via-[#6D4FD9] to-[#8B5CF6] hover:opacity-90 text-white shadow-lg shadow-[#4F3CC9]/25 transition-all duration-300 hover:shadow-[#4F3CC9]/40"
                  disabled={login.isPending}
                  data-testid="button-modal-login"
                >
                  {login.isPending ? "로그인 중..." : "로그인"}
                </Button>
              </form>

              <div className="mt-6 pt-6 border-t border-gray-200 text-center text-sm text-gray-500">
                계정이 없으신가요?{" "}
                <button 
                  className="text-[#4F3CC9] hover:text-[#6D4FD9] font-medium transition-colors"
                  onClick={() => {
                    setShowLoginModal(false);
                    setShowRegisterModal(true);
                  }}
                >
                  회원가입
                </button>
              </div>
              
              <div className="mt-4 flex items-center justify-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  실시간 거래
                </span>
                <span>|</span>
                <span>24시간 운영</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Register Modal */}
      <Dialog open={showRegisterModal} onOpenChange={(open) => { setShowRegisterModal(open); if (!open) { setRegisterErrorMessage(""); setUsernameChecked(false); setUsernameCheckMessage(""); setUsernameAvailable(false); } }}>
        <DialogContent className="sm:max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">회원가입</DialogTitle>
          <div className="relative min-w-0 max-w-full">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl overflow-x-hidden">
              <button 
                onClick={() => setShowRegisterModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
                data-testid="button-close-register-modal"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-4">
                <div className="mx-auto mb-3 flex w-fit items-center justify-center rounded-xl bg-[#071525] px-7 py-4">
                  <img src="/multibank-group-logo.png" alt="MultiBank Group" className="h-11 w-auto max-w-[240px] object-contain sm:h-12" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-1">회원가입</h2>
                <p className="text-gray-500 text-sm">지금 가입하고 거래를 시작하세요</p>
              </div>
              
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs text-gray-600 font-medium">아이디</label>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      value={regUsername}
                      onChange={(e) => { setRegUsername(e.target.value); setUsernameChecked(false); setUsernameCheckMessage(""); setUsernameAvailable(false); }}
                      placeholder="아이디 (3자 이상)"
                      className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm flex-1"
                      data-testid="input-reg-username"
                      required
                    />
                    <Button
                      type="button"
                      onClick={handleCheckUsername}
                      disabled={checkingUsername || regUsername.length < 3}
                      className="h-10 px-3 text-xs font-medium bg-[#4F3CC9]/10 hover:bg-[#4F3CC9]/20 text-[#4F3CC9] border border-[#4F3CC9]/30 whitespace-nowrap"
                      data-testid="button-check-username"
                    >
                      {checkingUsername ? "확인중..." : "중복확인"}
                    </Button>
                  </div>
                  {usernameChecked && usernameCheckMessage && (
                    <p className={`text-xs mt-1 ${usernameAvailable ? 'text-green-400' : 'text-red-400'}`} data-testid="text-username-check">
                      {usernameCheckMessage}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-gray-600 font-medium">이름</label>
                    <Input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="실명"
                      className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                      data-testid="input-reg-name"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-gray-600 font-medium">비밀번호</label>
                      <Input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="비밀번호 입력"
                        className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                        data-testid="input-reg-password"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-gray-600 font-medium">비밀번호 확인</label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="비밀번호 재입력"
                        className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                        data-testid="input-reg-confirm-password"
                        required
                      />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">대소문자, 숫자, 특수문자 필수 기입 8자리 이상</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-gray-600 font-medium">휴대폰 번호</label>
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                      data-testid="input-reg-phone"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-gray-600 font-medium">생년월일</label>
                    <Input
                      type="text"
                      value={regBirthDate}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setRegBirthDate(val);
                      }}
                      placeholder="예: 901231"
                      maxLength={6}
                      className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                      data-testid="input-reg-birthdate"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="register-address" className="text-xs text-gray-600 font-medium">주소지</label>
                  <Input
                    id="register-address"
                    type="text"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="도로명 주소와 상세주소를 입력해주세요"
                    maxLength={200}
                    className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                    data-testid="input-reg-address"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-gray-600 font-medium">가입경로</label>
                  <Input
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value)}
                    placeholder="가입코드 또는 가입하게 된 경로"
                    className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                    data-testid="input-reg-signup-source"
                  />
                  <p className="text-xs text-gray-500">총판 가입코드를 입력하면 해당 총판에 연결됩니다.</p>
                </div>

                <div className="pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-500 mb-2">출금 계좌 정보</p>
                  
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs text-gray-600 font-medium">은행 선택</label>
                      <Select value={bankName} onValueChange={setBankName}>
                        <SelectTrigger className="h-10 bg-gray-50 border-gray-200 text-gray-900 text-sm">
                          <SelectValue placeholder="은행을 선택하세요" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-gray-200 max-h-60 overflow-y-auto">
                          {KOREAN_BANKS.map((bank) => (
                            <SelectItem key={bank} value={bank} className="text-gray-900 hover:bg-gray-100">
                              {bank}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-gray-600 font-medium">예금주</label>
                        <Input
                          type="text"
                          value={accountHolder}
                          onChange={(e) => setAccountHolder(e.target.value)}
                          placeholder="예금주명"
                          className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                          data-testid="input-reg-account-holder"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-gray-600 font-medium">계좌번호</label>
                        <Input
                          type="text"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          placeholder="- 없이 입력"
                          className="h-10 bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 focus:border-[#8B5CF6]/50 text-sm"
                          data-testid="input-reg-account-number"
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {registerErrorMessage && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mt-2" data-testid="text-register-error">
                    <p className="text-red-400 text-sm text-center font-medium">{registerErrorMessage}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 text-base font-semibold bg-gradient-to-r from-[#4F3CC9] via-[#6D4FD9] to-[#8B5CF6] hover:opacity-90 text-white shadow-lg shadow-[#4F3CC9]/25 transition-all duration-300 hover:shadow-[#4F3CC9]/40 mt-4"
                  disabled={register.isPending}
                  data-testid="button-modal-register"
                >
                  {register.isPending ? "가입 중..." : "회원가입"}
                </Button>
              </form>

              <div className="mt-4 pt-4 border-t border-gray-200 text-center text-sm text-gray-500">
                이미 계정이 있으신가요?{" "}
                <button 
                  className="text-[#4F3CC9] hover:text-[#6D4FD9] font-medium transition-colors"
                  onClick={() => {
                    setShowRegisterModal(false);
                    setShowLoginModal(true);
                  }}
                >
                  로그인
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Trade History Modal */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent className="sm:max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">거래내역</DialogTitle>
          <div className="relative min-w-0 max-w-full">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl overflow-x-hidden">
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <History className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">거래내역</h2>
                <p className="text-gray-500 text-sm">나의 거래 기록과 보유금액을 확인하세요</p>
              </div>

              {/* Balance Card */}
              <div className="bg-gradient-to-r from-[#4F3CC9]/10 to-[#8B5CF6]/10 border border-[#4F3CC9]/30 rounded-xl p-4 mb-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Wallet className="w-6 h-6 text-[#4F3CC9]" />
                    <span className="text-gray-600">보유금액</span>
                  </div>
                  <span className="text-2xl font-bold text-gray-900">
                    {balanceData?.balance ? Number(balanceData.balance).toLocaleString() : '0'}원
                  </span>
                </div>
              </div>

              {/* Bet History */}
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                <h3 className="text-sm font-medium text-gray-500 mb-2">최근 거래 내역</h3>
                {betHistory && betHistory.length > 0 ? (
                  betHistory.slice(0, 10).map((bet: any) => (
                    <div 
                      key={bet.id} 
                      className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs px-2 py-0.5 rounded ${bet.direction === 'long' ? 'bg-red-500/20 text-red-400' : 'bg-red-500/20 text-red-400'}`}>
                            {bet.direction === 'long' ? '매수' : '매도'}
                          </span>
                          <span className="text-gray-900 font-medium">{bet.symbol}</span>
                          {bet.roundNumber && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-400">
                              {bet.roundNumber}회차
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {new Date(bet.createdAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}{' '}
                          {new Date(bet.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-gray-900 font-medium">
                          {Number(bet.amount).toLocaleString()}원
                        </div>
                        <div className={`text-xs ${bet.outcome === 'win' ? 'text-green-400' : bet.outcome === 'lose' ? 'text-red-400' : 'text-yellow-400'}`}>
                          {bet.outcome === 'win' ? '실현' : bet.outcome === 'lose' ? '실격' : '진행중'}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    거래 내역이 없습니다
                  </div>
                )}
              </div>

              <Button
                className="w-full mt-4 bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white"
                onClick={() => {
                  setShowHistoryModal(false);
                  setLocation("/trade");
                }}
              >
                거래하러 가기
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== 입금 신청 모달 ===== */}
      <Dialog open={showDepositPageModal} onOpenChange={(open) => { if (!open) { setShowDepositPageModal(false); setDepositAmount(''); setDepositSenderName(''); } }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg min-w-0 p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">입금 신청</DialogTitle>
          <div className="relative min-w-0 max-w-full overflow-x-hidden">
            <div className="absolute -inset-1 bg-gradient-to-r from-green-500/10 via-green-500/10 to-green-500/10 rounded-2xl blur-xl" />
            <div className="relative min-w-0 max-w-full backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
              {/* 헤더 */}
              <div className="flex items-center justify-between mb-5">
                <button onClick={() => { setShowDepositPageModal(false); setDepositAmount(''); setDepositSenderName(''); }}
                  className="flex items-center gap-2 text-gray-400 hover:text-gray-900 transition-colors">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                  <span className="text-sm">뒤로가기</span>
                </button>
                <h2 className="text-lg font-bold text-gray-900">입금 신청</h2>
                <button onClick={() => { setShowDepositPageModal(false); setDepositAmount(''); setDepositSenderName(''); }}
                  className="text-gray-400 hover:text-gray-900 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 현재 보유금액 */}
              <div className="bg-gradient-to-r from-[#4F3CC9]/10 to-[#8B5CF6]/10 border border-[#4F3CC9]/30 rounded-xl p-3 mb-5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 text-sm">현재 보유금액</span>
                  <span className="text-xl font-bold text-gray-900">{balanceData?.balance ? Number(balanceData.balance).toLocaleString() : '0'}원</span>
                </div>
              </div>

              {/* 입금 진행 절차 STEP 1~4 */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5">
                <h3 className="text-sm font-bold text-[#4F3CC9] mb-3">입금 진행 절차</h3>
                <div className="space-y-3">
                  {[
                    { step: '01', text: '인터넷뱅킹, 모바일뱅킹, 무통장 입금, ATM 등으로 송금 가능합니다. 입금 계좌는 수시로 변경될 수 있으니 이체 전 반드시 최신 계좌를 확인해 주세요.' },
                    { step: '02', text: '최소 입금 금액은 10,000원입니다. 금액을 잘못 입력하셨을 경우 정정 가능합니다.' },
                    { step: '03', text: "아래 '보내시는 분'란에 실제 송금 통장의 입금주 성함을 정확히 입력해 주세요. 닉네임 또는 다른 이름 입력 시 자동 매칭이 불가합니다." },
                    { step: '04', text: '입금 처리는 영업 시간(평일 오전 09:00 ~ 18:00) 내 순차적으로 진행됩니다. 입금신청 버튼 클릭 후 운영팀 확인을 거쳐 보유금액에 반영됩니다. 처리 완료 시 알림을 통해 안내드립니다.' },
                  ].map(({ step, text }) => (
                    <div key={step} className="flex gap-3">
                      <span className="shrink-0 w-8 h-8 rounded-full bg-green-500/20 border border-green-500/40 flex items-center justify-center text-green-400 text-xs font-bold">{step}</span>
                      <p className="text-gray-500 text-xs leading-relaxed pt-1">{text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 입금 계좌 정보 */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                    <p className="text-gray-600 text-sm font-medium mb-1">입금 계좌 정보</p>
                      <p className="text-gray-500 text-xs break-words">입금 계좌 정보는 고객센터를 통해 개별 안내드립니다.</p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch('/api/inquiries', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            title: '입금계좌 발급 요청',
                            content: '입금에 사용할 계좌 발급을 요청합니다. 고객센터 답변으로 계좌 정보를 안내해 주세요.',
                          }),
                        });
                        if (!res.ok) {
                          const data = await res.json();
                          throw new Error(data.error || '문의 생성에 실패했습니다');
                        }
                        refetchInquiries();
                        toast.success('입금계좌 안내 문의가 접수되었습니다.');
                        setShowDepositPageModal(false);
                        setShowMyInquiriesModal(true);
                      } catch (err: any) {
                        toast.error(err.message || '문의 생성에 실패했습니다');
                      }
                    }}
                      className="shrink-0 text-xs bg-[#4F3CC9]/10 border border-[#4F3CC9]/30 text-[#4F3CC9] px-3 py-1 rounded-full hover:bg-[#4F3CC9]/20 transition-colors whitespace-nowrap"
                    data-testid="button-deposit-inquiry"
                  >
                     입금계좌 발급 요청
                  </button>
                </div>
              </div>

              {/* 보내시는 분 */}
              <div className="mb-4">
                <label className="block text-gray-600 text-sm mb-2">보내시는 분 <span className="text-red-400">*</span></label>
                <Input
                  type="text"
                  value={depositSenderName}
                  onChange={(e) => setDepositSenderName(e.target.value)}
                  placeholder="실제 송금 통장의 예금주 성함 입력"
                  className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500"
                  data-testid="input-deposit-sender"
                />
              </div>

              {/* 입금 금액 */}
              <div className="mb-4">
                <label className="block text-gray-600 text-sm mb-2">입금 금액 <span className="text-red-400">*</span></label>
                <div className="relative">
                  <Input
                    type="text"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="금액을 입력하세요"
                    className="bg-gray-50 border-gray-200 text-gray-900 pr-12"
                    data-testid="input-deposit-amount"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">원</span>
                </div>
                {depositAmount && <p className="text-gray-500 text-xs mt-1">{Number(depositAmount).toLocaleString()}원</p>}
              </div>

              {/* 빠른 금액 */}
              <div className="grid grid-cols-4 gap-2 mb-2">
                {[10000, 50000, 100000, 500000].map((amt) => (
                  <button key={amt} onClick={() => setDepositAmount(String(Number(depositAmount || 0) + amt))}
                    className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid={`button-deposit-quick-${amt}`}>
                    +{amt / 10000}만
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5">
                <button onClick={() => setDepositAmount(String(Number(depositAmount || 0) + 1000000))}
                  className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid="button-deposit-quick-100">
                  +100만
                </button>
                <button onClick={() => setDepositAmount('')}
                  className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid="button-deposit-reset">
                  초기화
                </button>
              </div>

              {/* 입금신청 버튼 */}
              <Button
                className="w-full bg-green-600 hover:bg-green-700 text-gray-900 font-bold mb-6"
                disabled={depositSubmitting || !depositAmount || Number(depositAmount) <= 0 || !depositSenderName.trim()}
                data-testid="button-deposit-submit"
                onClick={async () => {
                  if (!depositSenderName.trim()) { toast.error('보내시는 분 성함을 입력해주세요'); return; }
                  if (!depositAmount || Number(depositAmount) <= 0) { toast.error('금액을 입력해주세요'); return; }
                  if (Number(depositAmount) < 10000) { toast.error('최소 입금금액은 10,000원입니다'); return; }
                  setDepositSubmitting(true);
                  try {
                    const res = await fetch('/api/transactions', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ type: 'deposit', amount: depositAmount, senderName: depositSenderName.trim() }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || '요청에 실패했습니다');

                    toast.success('입금 신청이 완료되었습니다.');
                    setDepositAmount('');
                    setDepositSenderName('');
                    setShowDepositPageModal(false);
                    refetchTransactions();
                  } catch (err: any) {
                    toast.error(err.message || '요청에 실패했습니다');
                  } finally {
                    setDepositSubmitting(false);
                  }
                }}
              >
                {depositSubmitting ? '처리중...' : '입금신청'}
              </Button>

              {/* 최근 입금 내역 */}
              <div>
                <h3 className="text-sm font-bold text-gray-600 mb-3">최근 입금 내역</h3>
                {(() => {
                  const depositHistory = (myTransactions || []).filter((t: any) => t.type === 'deposit').slice(0, 5);
                  if (depositHistory.length === 0) {
                    return <p className="text-gray-500 text-xs text-center py-4">입금 내역이 없습니다</p>;
                  }
                  return (
                    <div className="rounded-lg overflow-hidden border border-gray-200">
                      <table className="w-full table-fixed text-xs">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="text-left text-gray-500 px-3 py-2">신청금액</th>
                            <th className="text-center text-gray-500 px-3 py-2">상태</th>
                            <th className="text-right text-gray-500 px-3 py-2">신청일</th>
                          </tr>
                        </thead>
                        <tbody>
                          {depositHistory.map((t: any) => (
                            <tr key={t.id} className="border-t border-gray-100">
                              <td className="px-3 py-2 text-gray-900 font-medium">{Number(t.amount).toLocaleString()}원</td>
                              <td className="px-3 py-2 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-xs ${
                                  t.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                                  t.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                                  'bg-yellow-500/20 text-yellow-400'
                                }`}>
                                  {t.status === 'approved' ? '승인' : t.status === 'rejected' ? '거절' : '대기'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right text-gray-500">
                                {new Date(t.createdAt).toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== 출금 신청 모달 ===== */}
      <Dialog open={showWithdrawalPageModal} onOpenChange={(open) => { if (!open) { setShowWithdrawalPageModal(false); setWithdrawalAmount(''); } }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg min-w-0 p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">출금 신청</DialogTitle>
          <div className="relative min-w-0 max-w-full overflow-x-hidden">
            <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/10 via-blue-500/10 to-blue-500/10 rounded-2xl blur-xl" />
            <div className="relative min-w-0 max-w-full backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
              {/* 헤더 */}
              <div className="flex items-center justify-between mb-5">
                <button onClick={() => { setShowWithdrawalPageModal(false); setWithdrawalAmount(''); }}
                  className="flex items-center gap-2 text-gray-400 hover:text-gray-900 transition-colors">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                  <span className="text-sm">뒤로가기</span>
                </button>
                <h2 className="text-lg font-bold text-gray-900">출금 신청</h2>
                <button onClick={() => { setShowWithdrawalPageModal(false); setWithdrawalAmount(''); }}
                  className="text-gray-400 hover:text-gray-900 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 현재 보유금액 */}
              <div className="bg-gradient-to-r from-[#4F3CC9]/10 to-[#8B5CF6]/10 border border-[#4F3CC9]/30 rounded-xl p-3 mb-5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 text-sm">현재 보유금액</span>
                  <span className="text-xl font-bold text-gray-900">{balanceData?.balance ? Number(balanceData.balance).toLocaleString() : '0'}원</span>
                </div>
              </div>

              {/* 출금 진행 절차 STEP 1~4 */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5">
                <h3 className="text-sm font-bold text-blue-400 mb-3">출금 진행 절차</h3>
                <div className="space-y-3">
                  {[
                    { step: '01', text: '출금 처리는 영업 시간(평일 오전 09:00 ~ 18:00) 내 순차적으로 진행됩니다. 신청 즉시 보유금액에서 우선 차감됩니다.' },
                    { step: '02', text: '24시간 이상 지연 시, 등록된 출금 계좌 정보(은행명·계좌번호·예금주 성명)가 실제 계좌와 일치하는지 확인해 주세요.' },
                    { step: '03', text: '등록되지 않은 계좌로 출금을 원하실 경우 반드시 고객센터를 통해 사전에 변경 요청을 해주시기 바랍니다.' },
                    { step: '04', text: '출금신청 버튼 클릭 후 운영팀 검수를 거쳐 은행 이체가 진행됩니다. 처리 완료 시 알림을 통해 안내드립니다.' },
                  ].map(({ step, text }) => (
                    <div key={step} className="flex gap-3">
                      <span className="shrink-0 w-8 h-8 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 text-xs font-bold">{step}</span>
                      <p className="text-gray-500 text-xs leading-relaxed pt-1">{text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 출금 계좌 정보 (읽기전용) */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-600 mb-1">출금 계좌 정보</h3>
                {!user?.bankName && !user?.accountNumber ? (
                  <div className="text-center py-2">
                    <p className="text-yellow-400 text-xs mb-2">등록된 출금 계좌가 없습니다.</p>
                    <button onClick={() => { setShowWithdrawalPageModal(false); openMyPage(); }}
                      className="text-[#4F3CC9] text-xs underline hover:text-[#6D4FD9] transition-colors">
                      마이페이지에서 계좌 등록하기
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 justify-between gap-3">
                      <span className="shrink-0 text-gray-500 text-xs">거래은행</span>
                      <span className="min-w-0 break-words text-right text-gray-900 text-xs font-medium">{user?.bankName || '-'}</span>
                    </div>
                    <div className="flex min-w-0 justify-between gap-3">
                      <span className="shrink-0 text-gray-500 text-xs">계좌번호</span>
                      <span className="min-w-0 break-all text-right text-gray-900 text-xs font-medium">{user?.accountNumber || '-'}</span>
                    </div>
                    <div className="flex min-w-0 justify-between gap-3">
                      <span className="shrink-0 text-gray-500 text-xs">예금주</span>
                      <span className="min-w-0 break-words text-right text-gray-900 text-xs font-medium">{user?.accountHolder || '-'}</span>
                    </div>
                  </>
                )}
              </div>

              {/* 출금 가능액 */}
              <div className="flex justify-between items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 mb-4">
                <span className="text-gray-500 text-sm">출금가능액</span>
                <span className="text-gray-900 font-bold">{balanceData?.balance ? Number(balanceData.balance).toLocaleString() : '0'}원</span>
              </div>

              {/* 출금 금액 */}
              <div className="mb-4">
                <label className="block text-gray-600 text-sm mb-2">출금 금액 <span className="text-red-400">*</span></label>
                <div className="relative">
                  <Input
                    type="text"
                    value={withdrawalAmount}
                    onChange={(e) => setWithdrawalAmount(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="금액을 입력하세요"
                    className="bg-gray-50 border-gray-200 text-gray-900 pr-12"
                    data-testid="input-withdrawal-amount"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">원</span>
                </div>
                {withdrawalAmount && <p className="text-gray-500 text-xs mt-1">{Number(withdrawalAmount).toLocaleString()}원</p>}
                {withdrawalAmount && Number(withdrawalAmount) > Number(balanceData?.balance || 0) && (
                  <p className="text-red-400 text-xs mt-1">보유금액을 초과할 수 없습니다</p>
                )}
              </div>

              {/* 빠른 금액 */}
              <div className="grid grid-cols-4 gap-2 mb-2">
                {[10000, 50000, 100000, 500000].map((amt) => (
                  <button key={amt} onClick={() => setWithdrawalAmount(String(Math.min(Number(withdrawalAmount || 0) + amt, Number(balanceData?.balance || 0))))}
                    className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid={`button-withdrawal-quick-${amt}`}>
                    +{amt / 10000}만
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5">
                <button onClick={() => setWithdrawalAmount(String(balanceData?.balance ? Math.floor(Number(balanceData.balance)) : 0))}
                  className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid="button-withdrawal-all">
                  전액
                </button>
                <button onClick={() => setWithdrawalAmount('')}
                  className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs rounded transition-colors" data-testid="button-withdrawal-reset">
                  초기화
                </button>
              </div>

              {/* 출금신청 버튼 */}
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 text-gray-900 font-bold"
                disabled={
                  withdrawalSubmitting ||
                  !withdrawalAmount ||
                  Number(withdrawalAmount) <= 0 ||
                  Number(withdrawalAmount) > Number(balanceData?.balance || 0) ||
                  (!user?.bankName && !user?.accountNumber)
                }
                data-testid="button-withdrawal-submit"
                onClick={async () => {
                  if (!user?.bankName && !user?.accountNumber) { toast.error('출금 계좌를 먼저 등록해주세요'); return; }
                  if (!withdrawalAmount || Number(withdrawalAmount) <= 0) { toast.error('금액을 입력해주세요'); return; }
                  if (Number(withdrawalAmount) < 10000) { toast.error('최소 출금금액은 10,000원입니다'); return; }
                  if (Number(withdrawalAmount) > Number(balanceData?.balance || 0)) { toast.error('보유금액을 초과할 수 없습니다'); return; }
                  setWithdrawalSubmitting(true);
                  try {
                    const res = await fetch('/api/transactions', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ type: 'withdrawal', amount: withdrawalAmount }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || '요청에 실패했습니다');
                    setWithdrawalSuccessAmount(withdrawalAmount);
                    setShowWithdrawalPageModal(false);
                    setWithdrawalAmount('');
                    refetchBalance();
                    setShowWithdrawalSuccessModal(true);
                  } catch (err: any) {
                    toast.error(err.message || '요청에 실패했습니다');
                  } finally {
                    setWithdrawalSubmitting(false);
                  }
                }}
              >
                {withdrawalSubmitting ? '처리중...' : '출금신청'}
              </Button>

              {/* 최근 출금 내역 */}
              <div className="mt-4">
                <h3 className="text-sm font-bold text-gray-600 mb-3">최근 출금 내역</h3>
                {(() => {
                  const withdrawalHistory = (myTransactions || []).filter((t: any) => t.type === 'withdrawal').slice(0, 5);
                  if (withdrawalHistory.length === 0) {
                    return <p className="text-gray-500 text-xs text-center py-4">출금 내역이 없습니다</p>;
                  }
                  return (
                    <div className="rounded-lg overflow-hidden border border-gray-200">
                      <table className="w-full table-fixed text-xs">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="text-left text-gray-500 px-3 py-2">신청금액</th>
                            <th className="text-center text-gray-500 px-3 py-2">상태</th>
                            <th className="text-right text-gray-500 px-3 py-2">신청일</th>
                          </tr>
                        </thead>
                        <tbody>
                          {withdrawalHistory.map((t: any) => (
                            <tr key={t.id} className="border-t border-gray-100">
                              <td className="px-3 py-2 text-gray-900 font-medium">{Number(t.amount).toLocaleString()}원</td>
                              <td className="px-3 py-2 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-xs ${
                                  t.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                                  t.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                                  t.status === 'hold' ? 'bg-orange-500/20 text-orange-400' :
                                  'bg-yellow-500/20 text-yellow-400'
                                }`}>
                                  {t.status === 'approved' ? '승인' : t.status === 'rejected' ? '거절' : t.status === 'hold' ? '보류' : '대기'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right text-gray-500">
                                {new Date(t.createdAt).toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Customer Service Modal - 고객센터 메뉴 */}
      <Dialog open={showCustomerServiceModal} onOpenChange={(open) => { setShowCustomerServiceModal(open); if (open) refetchInquiries(); }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">고객센터</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
              <button 
                onClick={() => setShowCustomerServiceModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <Headphones className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">고객센터</h2>
                <p className="text-gray-500 text-sm">문의를 남기시면 빠르게 답변드립니다</p>
              </div>

              <div className="space-y-3">
                {/* 문의 작성하기 */}
                <button 
                  className="w-full block bg-gradient-to-r from-[#4F3CC9]/10 to-[#8B5CF6]/10 border border-[#4F3CC9]/30 rounded-xl p-4 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer text-left"
                  onClick={() => {
                    if (!user) {
                      toast.error("로그인이 필요합니다");
                      setShowCustomerServiceModal(false);
                      setShowLoginModal(true);
                      return;
                    }
                    const hasPending = myInquiries.some(inq => inq.status === 'pending');
                    if (hasPending) {
                      toast.error("이전 문의에 답변이 완료된 후 새로운 문의를 작성할 수 있습니다.");
                      return;
                    }
                    setShowCustomerServiceModal(false);
                    setShowInquiryFormModal(true);
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#4F3CC9]/10 rounded-full flex items-center justify-center">
                      <FileText className="w-6 h-6 text-[#4F3CC9]" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-gray-900 font-medium">문의 작성하기</h3>
                      <p className="text-[#4F3CC9] text-sm">새로운 문의를 작성합니다</p>
                      <p className="text-gray-500 text-xs">빠른 답변 보장</p>
                    </div>
                    <div className="text-[#4F3CC9]">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </div>
                </button>

                {/* 내 문의 내역 */}
                <button 
                  className="w-full block bg-gray-50 border border-gray-200 rounded-xl p-4 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer text-left"
                  onClick={() => {
                    if (!user) {
                      toast.error("로그인이 필요합니다");
                      setShowCustomerServiceModal(false);
                      setShowLoginModal(true);
                      return;
                    }
                    setShowCustomerServiceModal(false);
                    setShowMyInquiriesModal(true);
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#4F3CC9]/10 rounded-full flex items-center justify-center">
                      <MessageCircle className="w-6 h-6 text-[#4F3CC9]" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-gray-900 font-medium">내 문의 내역</h3>
                      <p className="text-[#4F3CC9] text-sm">작성한 문의와 답변 확인</p>
                      <p className="text-gray-500 text-xs">{myInquiries.length}건의 문의</p>
                    </div>
                    <div className="text-[#4F3CC9]">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </div>
                </button>

                {/* 입출금 내역 */}
                <button
                  className="w-full block bg-gray-50 border border-gray-200 rounded-xl p-4 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer text-left"
                  onClick={() => {
                    if (!user) {
                      toast.error("로그인이 필요합니다");
                      setShowCustomerServiceModal(false);
                      setShowLoginModal(true);
                      return;
                    }
                    setShowCustomerServiceModal(false);
                    refetchTransactions().then(() => setShowTransactionsModal(true));
                  }}
                  data-testid="button-my-transactions"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#4F3CC9]/10 rounded-full flex items-center justify-center">
                      <History className="w-6 h-6 text-[#6D4FD9]" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-gray-900 font-medium">입출금 내역</h3>
                      <p className="text-[#4F3CC9] text-sm">입금·출금 신청 및 처리 현황</p>
                      <p className="text-gray-500 text-xs">{myTransactions.length}건의 거래 내역</p>
                    </div>
                    <div className="text-[#4F3CC9]">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </div>
                </button>

                {/* 고객센터 (텔레그램) */}
                {telegramData?.telegramLink && (
                  <a 
                    href={telegramData.telegramLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full block bg-gradient-to-r from-sky-500/10 to-cyan-500/10 border border-sky-500/30 rounded-xl p-4 hover:border-sky-500/50 transition-colors cursor-pointer text-left"
                    onClick={() => setShowCustomerServiceModal(false)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-sky-500/20 rounded-full flex items-center justify-center">
                        <Phone className="w-6 h-6 text-sky-500" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-gray-900 font-medium">텔레그램 고객센터</h3>
                        <p className="text-sky-400 text-sm">텔레그램으로 바로 문의</p>
                        <p className="text-gray-500 text-xs">실시간 상담 가능</p>
                      </div>
                      <div className="text-sky-500">
                        <ChevronRight className="w-5 h-5" />
                      </div>
                    </div>
                  </a>
                )}

                {/* 고객센터 (카카오톡) */}
                {kakaoData?.kakaoLink && (
                  <a 
                    href={kakaoData.kakaoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full block bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border border-yellow-500/30 rounded-xl p-4 hover:border-yellow-500/50 transition-colors cursor-pointer text-left"
                    onClick={() => setShowCustomerServiceModal(false)}
                    data-testid="link-kakao"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-yellow-500/20 rounded-full flex items-center justify-center">
                        <MessageCircle className="w-6 h-6 text-yellow-500" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-gray-900 font-medium">카카오톡 고객센터</h3>
                        <p className="text-yellow-400 text-sm">카카오톡으로 바로 문의</p>
                        <p className="text-gray-500 text-xs">실시간 상담 가능</p>
                      </div>
                      <div className="text-yellow-500">
                        <ChevronRight className="w-5 h-5" />
                      </div>
                    </div>
                  </a>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Withdrawal Success Modal */}
      <AlertDialog open={showWithdrawalSuccessModal} onOpenChange={setShowWithdrawalSuccessModal}>
        <AlertDialogContent className="bg-white border border-gray-200">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-900 flex items-center gap-2">
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <Check className="w-5 h-5 text-green-500" />
              </div>
              출금 신청 완료
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-500 space-y-3">
              <p className="text-lg">
                <span className="text-green-400 font-bold">{Number(withdrawalSuccessAmount).toLocaleString()}원</span> 출금 신청이 완료되었습니다.
              </p>
              <p>처리까지 약 30분이 소요됩니다.</p>
              <p className="text-sm text-gray-500">가입 시 등록한 계좌로 입금됩니다.</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={() => setShowWithdrawalSuccessModal(false)}
              className="bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white"
            >
              확인
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Inquiry Form Modal - 문의 작성 */}
      <Dialog open={showInquiryFormModal} onOpenChange={setShowInquiryFormModal}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">문의 작성</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
              <button 
                onClick={() => setShowInquiryFormModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <FileText className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">문의 작성</h2>
                <p className="text-gray-500 text-sm">문의를 남기시면 빠르게 답변드립니다</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-500 mb-2">제목</label>
                  <input
                    type="text"
                    placeholder="문의 제목을 입력해주세요"
                    value={inquiryTitle}
                    onChange={(e) => setInquiryTitle(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#8B5CF6]"
                    data-testid="input-inquiry-title"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-2">내용</label>
                  <textarea
                    placeholder="문의 내용을 자세히 작성해주세요"
                    value={inquiryContent}
                    onChange={(e) => setInquiryContent(e.target.value)}
                    rows={5}
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#8B5CF6] resize-none"
                    data-testid="input-inquiry-content"
                  />
                </div>
                <Button
                  className="w-full bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white font-semibold py-3"
                  disabled={inquirySubmitting || !inquiryTitle.trim() || !inquiryContent.trim()}
                  onClick={async () => {
                    try {
                      setInquirySubmitting(true);
                      const res = await fetch('/api/inquiries', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ title: inquiryTitle, content: inquiryContent }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        throw new Error(data.error || '문의 등록에 실패했습니다');
                      }
                      toast.success('문의가 등록되었습니다. 빠른 시일 내에 답변드리겠습니다.');
                      setInquiryTitle('');
                      setInquiryContent('');
                      setShowInquiryFormModal(false);
                      refetchInquiries();
                      setShowMyInquiriesModal(true);
                    } catch (error: any) {
                      toast.error(error.message || '문의 등록에 실패했습니다');
                    } finally {
                      setInquirySubmitting(false);
                    }
                  }}
                  data-testid="button-submit-inquiry"
                >
                  {inquirySubmitting ? '등록 중...' : '문의 등록하기'}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* My Inquiries Modal - 내 문의 내역 */}
      <Dialog open={showMyInquiriesModal} onOpenChange={setShowMyInquiriesModal}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">내 문의 내역</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
              <button 
                onClick={() => setShowMyInquiriesModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <MessageCircle className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <div className="flex items-center justify-center gap-2 mb-1">
                  <h2 className="text-2xl font-bold text-gray-900">내 문의 내역</h2>
                  <button
                    onClick={() => refetchInquiries()}
                    className="p-1.5 text-gray-500 hover:text-[#4F3CC9] hover:bg-[#4F3CC9]/10 rounded-lg transition-colors"
                    title="새로고침"
                    data-testid="button-refresh-inquiries"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-gray-500 text-sm">총 {myInquiries.length}건의 문의</p>
              </div>

              <div className="space-y-3">
                {myInquiries.length === 0 ? (
                  <p className="text-gray-500 text-sm py-8 text-center">등록된 문의가 없습니다</p>
                ) : (
                  myInquiries.map((inquiry) => (
                    <div key={inquiry.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-gray-900 font-medium">{inquiry.title}</h3>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          inquiry.status === 'answered' 
                            ? 'bg-red-500/20 text-red-400' 
                            : 'bg-[#4F3CC9]/10 text-[#4F3CC9]'
                        }`}>
                          {inquiry.status === 'answered' ? '답변완료' : '대기중'}
                        </span>
                      </div>
                      <p className="text-gray-500 text-sm mb-2 whitespace-pre-wrap">{inquiry.content}</p>
                      <p className="text-gray-500 text-xs mb-3">
                        {new Date(inquiry.createdAt).toLocaleDateString('ko-KR', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                      
                      {inquiry.reply && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[#4F3CC9] text-sm font-medium">고객센터</span>
                            {inquiry.repliedAt && (
                              <span className="text-gray-500 text-xs">
                                {new Date(inquiry.repliedAt).toLocaleDateString('ko-KR', {
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-gray-600 text-sm whitespace-pre-wrap bg-[#4F3CC9]/10 p-3 rounded-lg">{inquiry.reply}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
              
              <Button
                className="w-full mt-4 bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white font-semibold"
                onClick={() => {
                  setShowMyInquiriesModal(false);
                  setShowInquiryFormModal(true);
                }}
              >
                새 문의 작성하기
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transactions Modal - 입출금 내역 */}
      <Dialog open={showTransactionsModal} onOpenChange={(open) => { setShowTransactionsModal(open); if (open) refetchTransactions(); }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">입출금 내역</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl max-h-[85vh] flex flex-col">
              <button
                onClick={() => setShowTransactionsModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="text-center mb-5">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <History className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <div className="flex items-center justify-center gap-2 mb-1">
                  <h2 className="text-2xl font-bold text-gray-900">입출금 내역</h2>
                  <button
                    onClick={() => refetchTransactions()}
                    className="p-1.5 text-gray-500 hover:text-[#4F3CC9] hover:bg-[#4F3CC9]/10 rounded-lg transition-colors"
                    title="새로고침"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-gray-500 text-sm">총 {myTransactions.length}건의 거래 내역</p>
              </div>

              {/* Filter Tabs */}
              <div className="flex gap-2 mb-4">
                {(['all', 'deposit', 'withdrawal'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setTransactionFilter(f)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      transactionFilter === f
                        ? 'bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] text-white'
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                    data-testid={`tab-transaction-${f}`}
                  >
                    {f === 'all' ? '전체' : f === 'deposit' ? '입금' : '출금'}
                  </button>
                ))}
              </div>

              {/* List */}
              <div className="overflow-y-auto flex-1 space-y-3 pr-1">
                {(() => {
                  const filtered = myTransactions.filter((t: any) =>
                    transactionFilter === 'all' || t.type === transactionFilter
                  );
                  if (filtered.length === 0) {
                    return (
                      <div className="text-center py-12 text-gray-500">
                        <History className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">거래 내역이 없습니다</p>
                      </div>
                    );
                  }
                  const statusMap: Record<string, { label: string; color: string; icon: React.ReactElement }> = {
                    pending: { label: '대기중', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30', icon: <Clock className="w-3 h-3" /> },
                    approved: { label: '승인', color: 'text-green-400 bg-green-500/10 border-green-500/30', icon: <CheckCircle className="w-3 h-3" /> },
                    rejected: { label: '거절', color: 'text-red-400 bg-red-500/10 border-red-500/30', icon: <XCircle className="w-3 h-3" /> },
                    hold: { label: '보류', color: 'text-orange-400 bg-orange-500/10 border-orange-500/30', icon: <Clock className="w-3 h-3" /> },
                  };
                  return filtered.map((tx: any) => {
                    const isDeposit = tx.type === 'deposit';
                    const status = statusMap[tx.status] || statusMap.pending;
                    return (
                      <div key={tx.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4" data-testid={`tx-item-${tx.id}`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {isDeposit
                              ? <ArrowDownCircle className="w-5 h-5 text-blue-400" />
                              : <ArrowUpCircle className="w-5 h-5 text-red-400" />
                            }
                            <span className={`font-semibold text-base ${isDeposit ? 'text-blue-400' : 'text-red-400'}`}>
                              {isDeposit ? '입금' : '출금'}
                            </span>
                          </div>
                          <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded border ${status.color}`}>
                            {status.icon}{status.label}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-900 font-bold text-lg">
                            {Number(tx.amount).toLocaleString('ko-KR')}원
                          </span>
                          <span className="text-gray-500 text-xs">
                            {new Date(tx.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul',
                              month: '2-digit', day: '2-digit',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </span>
                        </div>
                        {tx.bankName && (
                          <p className="text-gray-500 text-xs mt-1">
                            {tx.bankName} · {tx.accountHolder} · {tx.accountNumber}
                          </p>
                        )}
                        {tx.adminNote && (
                          <div className="mt-2 pt-2 border-t border-gray-200">
                            <p className="text-[#4F3CC9] text-xs font-medium mb-0.5">관리자 메모</p>
                            <p className="text-gray-600 text-xs">{tx.adminNote}</p>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Messages Modal - 쪽지함 */}
      <Dialog open={showMessagesModal} onOpenChange={setShowMessagesModal}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">쪽지함</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
              <button 
                onClick={() => { setShowMessagesModal(false); setSelectedMessage(null); }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <Mail className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">쪽지함</h2>
                <p className="text-gray-500 text-sm">
                  {selectedMessage ? '쪽지 내용' : `총 ${messages.length}건의 쪽지`}
                </p>
              </div>

              {selectedMessage ? (
                <div className="space-y-4">
                  <button
                    onClick={() => setSelectedMessage(null)}
                    className="flex items-center gap-2 text-[#4F3CC9] hover:text-[#6D4FD9] text-sm"
                  >
                    <ChevronRight className="w-4 h-4 rotate-180" />
                    목록으로 돌아가기
                  </button>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-gray-900 font-medium text-lg">{selectedMessage.title}</h3>
                    </div>
                    <p className="text-gray-600 text-sm whitespace-pre-wrap break-words mb-3">{selectedMessage.content}</p>
                    <p className="text-gray-500 text-xs">
                      {new Date(selectedMessage.createdAt).toLocaleDateString('ko-KR', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-gray-500 text-sm py-8 text-center">받은 쪽지가 없습니다</p>
                  ) : (
                    messages.map((msg) => (
                      <button
                        key={msg.id}
                        onClick={() => handleOpenMessage(msg)}
                        className={`w-full text-left bg-gray-50 border rounded-xl p-4 hover:border-[#8B5CF6]/50 transition-colors ${msg.isRead ? 'border-gray-200' : 'border-[#4F3CC9]/30 bg-[#4F3CC9]/10'}`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {!msg.isRead && <span className="w-2 h-2 bg-[#4F3CC9] rounded-full" />}
                            <h3 className={`font-medium ${msg.isRead ? 'text-gray-500' : 'text-gray-900'}`}>{msg.title}</h3>
                          </div>
                        </div>
                        <p className="text-gray-500 text-sm line-clamp-2">{msg.content}</p>
                        <p className="text-gray-500 text-xs mt-2">
                          {new Date(msg.createdAt).toLocaleDateString('ko-KR', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Announcements Modal */}
      <Dialog open={showAnnouncementsModal} onOpenChange={(open) => { setShowAnnouncementsModal(open); if (!open) setSelectedAnnouncement(null); }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg p-0 bg-transparent border-none shadow-none [&>button]:hidden max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogTitle className="sr-only">공지사항</DialogTitle>
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#4F3CC9]/20 via-[#8B5CF6]/20 to-[#4F3CC9]/20 rounded-2xl blur-xl" />
            <div className="relative backdrop-blur-xl bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
              <button 
                onClick={() => { setShowAnnouncementsModal(false); setSelectedAnnouncement(null); }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <Bell className="w-8 h-8 text-[#4F3CC9]" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">공지사항</h2>
                <p className="text-gray-500 text-sm">
                  {selectedAnnouncement ? '공지사항 상세' : '중요한 안내사항을 확인하세요'}
                </p>
              </div>

              {selectedAnnouncement ? (
                <div className="space-y-4">
                  <button
                    onClick={() => setSelectedAnnouncement(null)}
                    className="flex items-center gap-2 text-[#4F3CC9] hover:text-[#6D4FD9] text-sm"
                  >
                    <ChevronRight className="w-4 h-4 rotate-180" />
                    목록으로 돌아가기
                  </button>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <div className="flex items-start gap-3 mb-2">
                      {selectedAnnouncement.isPinned && (
                        <span className="px-2 py-0.5 bg-[#4F3CC9]/10 text-[#4F3CC9] rounded text-xs font-medium">고정</span>
                      )}
                      <h3 className="text-gray-900 font-medium text-lg">{selectedAnnouncement.title}</h3>
                    </div>
                    <p className="text-gray-500 text-xs mb-3">
                      등록일: {new Date(selectedAnnouncement.displayDate || selectedAnnouncement.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' })}
                    </p>
                    <p className="text-gray-600 text-sm whitespace-pre-wrap">{selectedAnnouncement.content}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {announcements.length === 0 ? (
                    <p className="text-gray-500 text-sm py-8 text-center">등록된 공지사항이 없습니다</p>
                  ) : (
                    announcements.map((ann) => (
                      <button
                        key={ann.id}
                        onClick={() => setSelectedAnnouncement(ann)}
                        className="w-full text-left bg-gray-50 border border-gray-200 rounded-xl p-4 hover:border-[#8B5CF6]/50 transition-colors"
                        data-testid={`announcement-item-${ann.id}`}
                      >
                        <div className="flex items-start gap-3">
                          {ann.isPinned && (
                            <span className="px-2 py-0.5 bg-[#4F3CC9]/10 text-[#4F3CC9] rounded text-xs font-medium">고정</span>
                          )}
                          <div className="flex-1">
                            <h3 className="text-gray-900 font-medium mb-1">{ann.title}</h3>
                            <p className="text-gray-500 text-sm line-clamp-2">{ann.content}</p>
                            <p className="text-gray-500 text-xs mt-1">
                              {new Date(ann.displayDate || ann.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* My Page Modal */}
      <Dialog open={showMyPageModal} onOpenChange={setShowMyPageModal}>
        <DialogContent className="bg-white border border-gray-200 text-gray-900 w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-x-hidden overflow-y-auto p-0">
          <div className="p-6">
            <DialogTitle className="text-xl font-bold text-gray-900 mb-6">마이페이지</DialogTitle>

            {/* 계정 정보 */}
            <div className="mb-6">
              <h3 className="text-base font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-200">계정 정보</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">아이디</label>
                  <input
                    type="text"
                    value={user?.username || ""}
                    readOnly
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-600 text-sm cursor-not-allowed"
                    data-testid="input-mypage-username"
                  />
                  <p className="text-xs text-gray-500 mt-1">로그인에 사용되는 고유 아이디입니다.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">새 비밀번호</label>
                    <Input
                      type="password"
                      placeholder="새 비밀번호"
                      value={myPageNewPassword}
                      onChange={e => setMyPageNewPassword(e.target.value)}
                      className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 text-sm"
                      data-testid="input-mypage-new-password"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">비밀번호 확인</label>
                    <Input
                      type="password"
                      placeholder="새 비밀번호 확인"
                      value={myPageConfirmPassword}
                      onChange={e => setMyPageConfirmPassword(e.target.value)}
                      className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 text-sm"
                      data-testid="input-mypage-confirm-password"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-500">영문, 숫자, 기호를 조합하여 안전한 비밀번호를 설정해 주세요. (비워두면 변경 안됨)</p>
              </div>
            </div>

            {/* 본인 정보 */}
            <div className="mb-6">
              <h3 className="text-base font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-200">본인 정보</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">이름</label>
                  <input
                    type="text"
                    value={(user as any)?.name || ""}
                    readOnly
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-600 text-sm cursor-not-allowed"
                    data-testid="input-mypage-name"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">생년월일 (YYMMDD)</label>
                  <input
                    type="text"
                    value={(user as any)?.birthDate || ""}
                    readOnly
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-600 text-sm cursor-not-allowed"
                    data-testid="input-mypage-birthdate"
                  />
                  <p className="text-xs text-gray-500 mt-1">회원 가입 시 등록한 정보 기준으로 표시됩니다.</p>
                </div>
              </div>
            </div>

            {/* 출금 계좌 */}
            <div className="mb-6">
              <h3 className="text-base font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-200">출금 계좌</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">은행명</label>
                  <Select value={myPageBankName} onValueChange={setMyPageBankName}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-gray-900 text-sm" data-testid="select-mypage-bank">
                      <SelectValue placeholder="은행 선택" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200 max-h-60">
                      {KOREAN_BANKS.map(bank => (
                        <SelectItem key={bank} value={bank} className="text-gray-600 focus:bg-gray-100 focus:text-gray-900">{bank}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500 mt-1">정산 및 출금 시 사용될 계좌 정보를 정확히 입력해 주세요.</p>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">계좌번호</label>
                  <Input
                    type="text"
                    placeholder="계좌번호 (숫자만)"
                    value={myPageAccountNumber}
                    onChange={e => setMyPageAccountNumber(e.target.value)}
                    className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 text-sm"
                    data-testid="input-mypage-account-number"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">예금주</label>
                  <Input
                    type="text"
                    placeholder="예금주명"
                    value={myPageAccountHolder}
                    onChange={e => setMyPageAccountHolder(e.target.value)}
                    className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-500 text-sm"
                    data-testid="input-mypage-account-holder"
                  />
                  <p className="text-xs text-gray-500 mt-1">회원 실명과 동일해야 정상 출금이 가능합니다.</p>
                </div>
              </div>
            </div>

            {/* 보유금 */}
            <div className="mb-6">
              <h3 className="text-base font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-200">보유금</h3>
              <div>
                <label className="block text-xs text-gray-500 mb-1">보유금액</label>
                <input
                  type="text"
                  value={`₩ ${balanceData?.balance ? Math.floor(parseFloat(balanceData.balance)).toLocaleString() : '0'}`}
                  readOnly
                  className="w-full bg-[#4F3CC9]/5 border border-[#4F3CC9]/20 rounded-lg px-3 py-2 text-[#4F3CC9] font-bold text-sm cursor-not-allowed"
                  data-testid="input-mypage-balance"
                />
              </div>
            </div>

            {/* 저장 버튼 */}
            <Button
              onClick={handleMyPageSave}
              disabled={myPageSaving}
              className="w-full bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white font-semibold h-11"
              data-testid="button-mypage-save"
            >
              {myPageSaving ? "저장 중..." : "저장하기"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Login Error Alert Dialog */}
      <AlertDialog open={!!loginErrorMessage} onOpenChange={() => setLoginErrorMessage("")}>
        <AlertDialogContent className="bg-white border border-red-500/30">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-500 flex items-center gap-2">
              <X className="w-5 h-5" />
              로그인 실패
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-600">
              {loginErrorMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={() => setLoginErrorMessage("")}
              className="bg-gradient-to-r from-[#4F3CC9] to-[#8B5CF6] hover:opacity-90 text-white"
            >
              확인
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Pending Approval Dialog */}
      <AlertDialog open={showPendingApprovalModal} onOpenChange={setShowPendingApprovalModal}>
        <AlertDialogContent className="bg-white border border-amber-300/50 max-w-sm">
          <AlertDialogHeader>
            <div className="flex justify-center mb-2">
              <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center">
                <Clock className="w-7 h-7 text-amber-500" />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-gray-900 text-lg">
              승인 대기 중
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-gray-600 leading-relaxed">
              회원가입이 완료되었습니다.<br />
              <span className="font-semibold text-amber-600">관리자 승인 후 로그인이 가능합니다.</span><br />
              <span className="text-sm text-gray-500 mt-1 block">승인까지 잠시 기다려 주세요.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="justify-center">
            <AlertDialogAction
              onClick={() => setShowPendingApprovalModal(false)}
              className="bg-gradient-to-r from-amber-500 to-amber-600 hover:opacity-90 text-white px-8"
            >
              확인
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
