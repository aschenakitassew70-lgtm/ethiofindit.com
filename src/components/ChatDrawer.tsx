import { Check, Handshake, MessageSquare, Send, Wifi, WifiOff, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import type { ChatMessage, ChatThread, CurrencyCode, MarketplaceUser, Product } from '../types/marketplace';

interface ChatDrawerProps {
  open: boolean;
  onClose: () => void;
  user: MarketplaceUser | null;
  authToken: string | null;
  targetProduct: Product | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

export function ChatDrawer({
  open,
  onClose,
  user,
  authToken,
  targetProduct,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: ChatDrawerProps) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [offerMode, setOfferMode] = useState(false);
  const [offerPrice, setOfferPrice] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [sending, setSending] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activeThreadIdRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  const loadThreads = useCallback(async () => {
    if (!authToken) return;
    const res = await fetch('/api/chat/threads', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      const list = (data.threads || []) as ChatThread[];
      setThreads(list);
      if (!activeThreadIdRef.current && list.length > 0) {
        setActiveThreadId(list[0].id);
      }
    }
  }, [authToken]);

  const loadMessages = useCallback(
    async (threadId: number) => {
      if (!authToken) return;
      const res = await fetch(`/api/chat/threads/${threadId}/messages`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    },
    [authToken]
  );

  // Open or create thread when user launches chat from a product card/modal
  useEffect(() => {
    if (!open || !authToken || !targetProduct) return;
    let cancelled = false;
    fetch('/api/chat/threads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ productId: targetProduct.id }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          onNotify(d.error || 'Could not open chat for this listing.');
          return;
        }
        if (cancelled) return;
        const thread = d.thread as ChatThread;
        setThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
        setActiveThreadId(thread.id);
        setMessages(d.messages || []);
        setOfferPrice(String(Math.round(targetProduct.price_etb * 0.9)));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, authToken, targetProduct, onNotify]);

  // Load threads when drawer opens
  useEffect(() => {
    if (open && authToken) {
      loadThreads();
    }
  }, [open, authToken, loadThreads]);

  // Load messages when activeThreadId changes
  useEffect(() => {
    if (open && authToken && activeThreadId) {
      loadMessages(activeThreadId);
    }
  }, [open, authToken, activeThreadId, loadMessages]);

  // Scroll to newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeThreadId]);

  // Real WebSocket lifecycle tied to authToken
  useEffect(() => {
    if (!authToken) {
      setWsConnected(false);
      return;
    }

    let closedIntentionally = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    function connect() {
      if (closedIntentionally || !authToken) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data)) as {
            type?: string;
            threadId?: number;
            message?: ChatMessage;
            messageId?: number;
            offerStatus?: 'accepted' | 'declined';
          };

          if (data.type === 'chat:message' && data.message) {
            const incoming = data.message;
            if (incoming.thread_id === activeThreadIdRef.current) {
              setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
            }
            setThreads((prev) =>
              prev
                .map((t) =>
                  t.id === incoming.thread_id
                    ? {
                        ...t,
                        last_message_preview:
                          incoming.message_type === 'offer' && incoming.offer_price_etb
                            ? `Offer: ${Math.round(incoming.offer_price_etb).toLocaleString('en-US')} ETB`
                            : incoming.body,
                        last_message_at: incoming.created_at,
                      }
                    : t
                )
                .sort((a, b) => (a.id === incoming.thread_id ? -1 : b.id === incoming.thread_id ? 1 : 0))
            );
          } else if (data.type === 'chat:offer_updated' && data.messageId && data.offerStatus) {
            setMessages((prev) =>
              prev.map((m) => (m.id === data.messageId ? { ...m, offer_status: data.offerStatus! } : m))
            );
          }
        } catch {
          // ignore malformed socket frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (!closedIntentionally) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    }

    connect();

    return () => {
      closedIntentionally = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [authToken]);

  if (!open) return null;

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !activeThreadId) return;
    if (offerMode && (!offerPrice || Number(offerPrice) <= 0)) {
      onNotify('Enter a valid offer amount in ETB.');
      return;
    }
    const messageBody = text.trim() || (offerMode ? `Price offer: ${Math.round(Number(offerPrice))} ETB` : '');
    if (!messageBody) return;

    setSending(true);
    try {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'chat:send',
            threadId: activeThreadId,
            messageType: offerMode ? 'offer' : 'text',
            body: messageBody,
            offerPriceEtb: offerMode ? Number(offerPrice) : undefined,
          })
        );
        setText('');
        if (offerMode) setOfferMode(false);
      } else {
        const res = await fetch(`/api/chat/threads/${activeThreadId}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            messageType: offerMode ? 'offer' : 'text',
            body: messageBody,
            offerPriceEtb: offerMode ? Number(offerPrice) : undefined,
          }),
        });
        const d = await res.json();
        if (!res.ok) {
          onNotify(d.error || 'Could not send message.');
          return;
        }
        if (d.message) {
          setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
        }
        setText('');
        if (offerMode) setOfferMode(false);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleRespondOffer(messageId: number, action: 'accepted' | 'declined') {
    if (!authToken) return;
    const res = await fetch(`/api/chat/offers/${messageId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not update offer.');
      return;
    }
    setMessages((prev) => {
      const updated = prev.map((m) => (m.id === messageId ? { ...m, offer_status: action } : m));
      if (d.replyMessage && !updated.some((m) => m.id === d.replyMessage.id)) {
        updated.push(d.replyMessage);
      }
      return updated;
    });
    onNotify(`Offer ${action}.`);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex justify-end">
      <div className="bg-white dark:bg-[#141D18] text-[#121A15] dark:text-[#F1F5F2] w-full max-w-3xl h-full flex flex-col shadow-2xl border-l border-[#E4E6DF] dark:border-[#24322A]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#121A15] dark:text-white">
                Buyer–Seller Live Chat &amp; Price Negotiation
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                {wsConnected ? (
                  <>
                    <Wifi className="w-3 h-3 text-[#275A39] dark:text-[#D8FF3E]" />
                    <span className="text-[#275A39] dark:text-[#D8FF3E] font-medium">Real-time WebSocket active</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-[#9CA3AF]" />
                    <span>{authToken ? 'Syncing via HTTPS fallback' : 'Sign in required'}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live chat"
            className="p-1.5 rounded-lg hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user || !authToken ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <MessageSquare className="w-10 h-10 text-[#616B64] dark:text-[#A3B1A8]" />
            <div className="space-y-1 max-w-sm">
              <h3 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
                Sign in to chat &amp; negotiate
              </h3>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Buyer–seller messages and structured ETB price offers are authenticated and stored securely on the server.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="px-5 py-2.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg"
            >
              Sign In or Create Account
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
            {/* Thread List */}
            <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310] overflow-y-auto max-h-48 md:max-h-none">
              <div className="px-4 py-3 border-b border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between text-xs font-semibold text-[#525D55] dark:text-[#A3B1A8]">
                <span>Conversations ({threads.length})</span>
                <button type="button" onClick={loadThreads} className="underline text-[#121A15] dark:text-[#D8FF3E]">
                  Refresh
                </button>
              </div>
              {threads.length === 0 ? (
                <p className="p-4 text-xs text-[#616B64] dark:text-[#A3B1A8]">
                  No conversations yet. Open any product listing and click &ldquo;Chat &amp; Make an Offer&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-[#ECEEE7] dark:divide-[#24322A]">
                  {threads.map((th) => {
                    const partnerName = user.id === th.buyer_id ? th.seller_name : th.buyer_name;
                    const active = th.id === activeThreadId;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setActiveThreadId(th.id)}
                        className={`w-full text-left p-3.5 transition-colors flex items-start gap-2.5 ${
                          active
                            ? 'bg-white dark:bg-[#141D18] border-l-2 border-[#121A15] dark:border-[#D8FF3E]'
                            : 'hover:bg-white/60 dark:hover:bg-[#141D18]/60'
                        }`}
                      >
                        {getSafeImageUrl(th.product_image) && (
                          <img
                            src={getSafeImageUrl(th.product_image)}
                            alt={th.product_title}
                            className="w-10 h-10 rounded-lg object-cover border border-[#DCE0D5] dark:border-[#24322A] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#121A15] dark:text-white truncate">{partnerName}</p>
                          <p className="text-[11px] font-medium text-[#275A39] dark:text-[#D8FF3E] truncate">
                            {th.product_title}
                          </p>
                          <p className="text-[11px] text-[#616B64] dark:text-[#A3B1A8] truncate mt-0.5">
                            {th.last_message_preview}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Active Conversation */}
            <div className="md:col-span-8 flex flex-col min-h-0">
              {activeThread ? (
                <>
                  <div className="px-4 py-3 border-b border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between gap-3 bg-white dark:bg-[#141D18]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#121A15] dark:text-white truncate">
                        {activeThread.product_title}
                      </p>
                      <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                        Asking: <strong className="font-mono">{formatMoney(activeThread.product_price_etb, currency, rates)}</strong> ·{' '}
                        {user.id === activeThread.buyer_id
                          ? `Seller: ${activeThread.seller_name}`
                          : `Buyer: ${activeThread.buyer_name}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAF8] dark:bg-[#0D1310]">
                    {messages.length === 0 ? (
                      <p className="text-xs text-[#616B64] dark:text-[#A3B1A8] text-center py-8">
                        Start the conversation or send a structured price offer below.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.sender_id === user.id;
                        const isOffer = m.message_type === 'offer';
                        const isSellerOnThread = user.id === activeThread.seller_id || user.role === 'admin';
                        return (
                          <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                            <div
                              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs space-y-1.5 ${
                                m.message_type === 'offer_accepted'
                                  ? 'bg-[#E8F5E9] dark:bg-[#193323] border border-[#A5D6A7] dark:border-[#305C3F] text-[#1B5E20] dark:text-[#D8FF3E]'
                                  : m.message_type === 'offer_declined'
                                    ? 'bg-[#FFF5F5] dark:bg-[#2A1515] border border-[#FECACA] dark:border-[#5C2424] text-[#991B1B] dark:text-[#FCA5A5]'
                                    : isOffer
                                      ? 'bg-[#FAFFE6] dark:bg-[#232D1B] border border-[#C6D96B] dark:border-[#4B6130] text-[#121A15] dark:text-white'
                                      : mine
                                        ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]'
                                        : 'bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] text-[#121A15] dark:text-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                                <span className="font-semibold">{m.sender_name || (mine ? 'You' : 'Partner')}</span>
                                <span className="font-mono">{m.created_at.slice(11, 16)}</span>
                              </div>

                              {isOffer && m.offer_price_etb && (
                                <div className="flex items-center gap-2 font-mono font-semibold text-sm text-[#121A15] dark:text-[#D8FF3E]">
                                  <Handshake className="w-4 h-4 text-[#275A39] dark:text-[#D8FF3E]" />
                                  <span>Offer: {formatMoney(m.offer_price_etb, currency, rates)}</span>
                                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white">
                                    {m.offer_status}
                                  </span>
                                </div>
                              )}

                              <p className="leading-relaxed">{m.body}</p>

                              {isOffer && m.offer_status === 'pending' && isSellerOnThread && !mine && (
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleRespondOffer(m.id, 'accepted')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#275A39] text-white rounded-md font-semibold text-[11px]"
                                  >
                                    <Check className="w-3 h-3" /> Accept Offer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRespondOffer(m.id, 'declined')}
                                    className="px-2.5 py-1 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] text-[#DC2626] rounded-md font-semibold text-[11px]"
                                  >
                                    Decline
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Composer */}
                  <form onSubmit={handleSend} className="p-3.5 border-t border-[#E4E6DF] dark:border-[#24322A] bg-white dark:bg-[#141D18] space-y-2.5">
                    {offerMode && (
                      <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#FAFFE6] dark:bg-[#232D1B] border border-[#DCE6A3] dark:border-[#4B6130] rounded-lg text-xs">
                        <Handshake className="w-4 h-4 text-[#275A39] dark:text-[#D8FF3E]" />
                        <span className="font-semibold text-[#121A15] dark:text-white">Your Offer (ETB):</span>
                        <input
                          required
                          type="number"
                          min={1}
                          value={offerPrice}
                          onChange={(e) => setOfferPrice(e.target.value)}
                          placeholder="e.g. 14500"
                          className="w-32 px-2.5 py-1 bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded font-mono font-semibold text-[#121A15] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setOfferMode(false)}
                          className="ml-auto text-[#616B64] dark:text-[#A3B1A8] hover:text-[#121A15] dark:hover:text-white"
                        >
                          Cancel Offer
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      {user.id === activeThread.buyer_id && (
                        <button
                          type="button"
                          onClick={() => {
                            setOfferMode((v) => !v);
                            if (!offerPrice) setOfferPrice(String(Math.round(activeThread.product_price_etb * 0.9)));
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border shrink-0 ${
                            offerMode
                              ? 'bg-[#D8FF3E] border-[#121A15] text-[#121A15]'
                              : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white hover:bg-[#EFF1EA] dark:hover:bg-[#1E2A23]'
                          }`}
                        >
                          <Handshake className="w-3.5 h-3.5" />
                          <span>Make an Offer</span>
                        </button>
                      )}
                      <input
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={
                          offerMode
                            ? 'Optional note for seller (e.g. pickup today)...'
                            : 'Write a message...'
                        }
                        className="flex-1 px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sending}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95 disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{offerMode ? 'Send Offer' : 'Send'}</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6 text-xs text-[#616B64] dark:text-[#A3B1A8]">
                  Select a conversation on the left to view messages.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
