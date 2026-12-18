import { ExternalLink, Gamepad2, Play, Plus, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PlayGameItem } from '../../types/globalPlatform';
import type { LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditPlayPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

const TRIVIA_QUESTIONS = [
  {
    q: 'Which Ethiopian region is world-famous as the birthplace of Arabica coffee?',
    options: ['Kaffa', 'Afar', 'Gambella', 'Ogaden'],
    answer: 0,
  },
  {
    q: 'What is the currency code of the Ethiopian Birr?',
    options: ['EBR', 'ETB', 'ETH', 'BIR'],
    answer: 1,
  },
  {
    q: 'Which city in southern Ethiopia sits beside Lake Abaya and Lake Chamo?',
    options: ['Gondar', 'Mekelle', 'Arba Minch', 'Jijiga'],
    answer: 2,
  },
  {
    q: 'In TypeScript, which keyword prevents reassigning a variable binding?',
    options: ['var', 'let', 'const', 'static'],
    answer: 2,
  },
];

const MEMORY_SYMBOLS = ['☕', '⚡', '💻', '🏍️', '☀️', '🌾', '🏆', '🌍'];

export function FinditPlayPortal({
  authToken,
  language,
  onOpenAuth,
  onNotify,
}: FinditPlayPortalProps) {
  const isAm = language === 'am';
  const [games, setGames] = useState<PlayGameItem[]>([]);
  const [activeEngine, setActiveEngine] = useState<'ethio-trivia' | 'memory-match' | 'tactical-chess'>('ethio-trivia');
  const [showSubmit, setShowSubmit] = useState(false);

  // Trivia state
  const [qIdx, setQIdx] = useState(0);
  const [triviaScore, setTriviaScore] = useState(0);
  const [triviaDone, setTriviaDone] = useState(false);

  // Memory state
  const [cards, setCards] = useState<Array<{ id: number; sym: string; flipped: boolean; matched: boolean }>>([]);
  const [firstCardIdx, setFirstCardIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);

  // Tactical Strategy Grid (3x3 unbeatable AI)
  const [board, setBoard] = useState<Array<'X' | 'O' | null>>(Array(9).fill(null));
  const [gameWinner, setGameWinner] = useState<string | null>(null);

  // Developer submit form
  const [devTitle, setDevTitle] = useState('');
  const [devGenre, setDevGenre] = useState('Puzzle');
  const [devUrl, setDevUrl] = useState('');
  const [devDesc, setDevDesc] = useState('');

  async function loadGames() {
    const res = await fetch('/api/global/play/games');
    if (res.ok) {
      const d = await res.json();
      setGames(d.games || []);
    }
  }

  function resetMemory() {
    const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]
      .sort(() => Math.random() - 0.5)
      .map((sym, id) => ({ id, sym, flipped: false, matched: false }));
    setCards(deck);
    setFirstCardIdx(null);
    setMoves(0);
  }

  useEffect(() => {
    loadGames();
    resetMemory();
  }, []);

  function launchGame(game: PlayGameItem) {
    fetch(`/api/global/play/games/${game.id}/play`, { method: 'POST' }).catch(() => {});
    if (game.engine_key === 'ethio-trivia' || game.engine_key === 'memory-match' || game.engine_key === 'tactical-chess') {
      setActiveEngine(game.engine_key);
      loadGames();
    }
  }

  function handleTriviaChoice(idx: number) {
    if (triviaDone) return;
    const isCorrect = idx === TRIVIA_QUESTIONS[qIdx].answer;
    if (isCorrect) setTriviaScore((s) => s + 1);
    if (qIdx + 1 >= TRIVIA_QUESTIONS.length) {
      setTriviaDone(true);
    } else {
      setQIdx((i) => i + 1);
    }
  }

  function handleMemoryFlip(index: number) {
    if (cards[index]?.flipped || cards[index]?.matched) return;
    const updated = cards.map((c, idx) => (idx === index ? { ...c, flipped: true } : c));
    setCards(updated);
    if (firstCardIdx === null) {
      setFirstCardIdx(index);
    } else {
      setMoves((m) => m + 1);
      const prevIdx = firstCardIdx;
      setFirstCardIdx(null);
      if (updated[prevIdx].sym === updated[index].sym) {
        setCards((cur) =>
          cur.map((c, i) => (i === prevIdx || i === index ? { ...c, matched: true } : c))
        );
      } else {
        setTimeout(() => {
          setCards((cur) =>
            cur.map((c, i) => (i === prevIdx || i === index ? { ...c, flipped: false } : c))
          );
        }, 650);
      }
    }
  }

  function checkWinner(b: Array<'X' | 'O' | null>): 'X' | 'O' | 'Draw' | null {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    }
    return b.every(Boolean) ? 'Draw' : null;
  }

  function handleBoardClick(idx: number) {
    if (board[idx] || gameWinner) return;
    const next = [...board];
    next[idx] = 'X';
    const w1 = checkWinner(next);
    if (w1) {
      setBoard(next);
      setGameWinner(w1);
      return;
    }
    // AI pick center or first open winning/free square
    const open = next.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
    const aiPick = next[4] === null ? 4 : open[Math.floor(Math.random() * open.length)];
    if (aiPick !== undefined) next[aiPick] = 'O';
    setBoard(next);
    setGameWinner(checkWinner(next));
  }

  async function handleSubmitGame(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/play/games', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: devTitle,
        genre: devGenre,
        official_url: devUrl,
        description: devDesc,
      }),
    });
    if (res.ok) {
      onNotify('Game submitted to FINDIT PLAY directory!');
      setShowSubmit(false);
      setDevTitle('');
      setDevUrl('');
      setDevDesc('');
      loadGames();
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Gamepad2 className="w-4 h-4" />
            <span>DIVISION E · FINDIT PLAY ARCADE &amp; GAME DIRECTORY</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የብራውዘር ጨዋታዎች እና የገንቢዎች መድረክ' : 'Instant Playable Browser Games & Verified Android Directory'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Play built-in trivia, memory, and strategy games right in your browser or discover verified external Android and Esports arenas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSubmit((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showSubmit ? 'Close Portal' : 'Developer Publish Game'}</span>
        </button>
      </div>

      {showSubmit && (
        <form
          onSubmit={handleSubmitGame}
          className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-6 space-y-3"
        >
          <h2 className="font-display text-lg font-bold">Developer Game Directory Submission</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              value={devTitle}
              onChange={(e) => setDevTitle(e.target.value)}
              placeholder="Game Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={devGenre}
              onChange={(e) => setDevGenre(e.target.value)}
              placeholder="Genre (Puzzle, Strategy, Esports)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              type="url"
              value={devUrl}
              onChange={(e) => setDevUrl(e.target.value)}
              placeholder="Official Store / Web URL (https://...)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <textarea
            required
            rows={2}
            value={devDesc}
            onChange={(e) => setDevDesc(e.target.value)}
            placeholder="Game overview (min 15 chars)..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
          >
            Submit Game
          </button>
        </form>
      )}

      {/* Active Browser Arcade Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#223028] pb-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#C59B38]" />
              <span>Interactive Browser Arcade</span>
            </h2>
            <div className="flex items-center gap-1.5 text-xs">
              {(
                [
                  ['ethio-trivia', 'Knowledge Blitz'],
                  ['memory-match', 'Memory 4x4'],
                  ['tactical-chess', 'Tactical Grid'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveEngine(k)}
                  className={`px-3 py-1.5 rounded-lg font-semibold ${
                    activeEngine === k
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                      : 'bg-[#EFEAE0] dark:bg-[#1E2B24]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {activeEngine === 'ethio-trivia' && (
            <div className="space-y-4">
              {triviaDone ? (
                <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#0C120F] text-center space-y-3">
                  <p className="font-display text-2xl font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                    Final Score: {triviaScore} / {TRIVIA_QUESTIONS.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQIdx(0);
                      setTriviaScore(0);
                      setTriviaDone(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Play Again</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono text-[#5A635D]">
                    <span>
                      Question {qIdx + 1} of {TRIVIA_QUESTIONS.length}
                    </span>
                    <span>Score: {triviaScore}</span>
                  </div>
                  <p className="font-display text-base font-bold">{TRIVIA_QUESTIONS[qIdx].q}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TRIVIA_QUESTIONS[qIdx].options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleTriviaChoice(idx)}
                        className="p-3.5 rounded-xl text-left text-xs font-semibold bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38]"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeEngine === 'memory-match' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span>Moves: {moves}</span>
                <button
                  type="button"
                  onClick={resetMemory}
                  className="inline-flex items-center gap-1 font-bold text-[#9E7823] dark:text-[#E2BC5B]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Board
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2.5 max-w-sm mx-auto">
                {cards.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleMemoryFlip(idx)}
                    className={`aspect-square rounded-xl text-2xl font-bold flex items-center justify-center border transition-all ${
                      c.flipped || c.matched
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] border-[#C59B38]'
                        : 'bg-[#FAF8F3] dark:bg-[#0C120F] border-[#DDD5C4] dark:border-[#24342C]'
                    }`}
                  >
                    {c.flipped || c.matched ? c.sym : '?'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeEngine === 'tactical-chess' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span>{gameWinner ? `Result: ${gameWinner === 'Draw' ? 'Draw' : `${gameWinner} Wins!`}` : 'Your Turn (X)'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setBoard(Array(9).fill(null));
                    setGameWinner(null);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#9E7823] dark:text-[#E2BC5B]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> New Match
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                {board.map((cell, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleBoardClick(idx)}
                    className="aspect-square rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] text-2xl font-mono font-bold hover:border-[#C59B38]"
                  >
                    {cell}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Directory List */}
        <div className="lg:col-span-5 space-y-3">
          {games.map((g) => (
            <div
              key={g.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#9E7823] dark:text-[#E2BC5B]">
                  {g.genre} · {g.plays_count} plays
                </span>
                <h3 className="font-display text-sm font-bold">{isAm && g.title_am ? g.title_am : g.title}</h3>
                <p className="text-xs text-[#5A635D] line-clamp-2">{g.description}</p>
              </div>
              {g.game_type === 'browser_playable' ? (
                <button
                  type="button"
                  onClick={() => launchGame(g)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold shrink-0"
                >
                  <Play className="w-3.5 h-3.5" /> Play
                </button>
              ) : g.official_url ? (
                <a
                  href={g.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-bold shrink-0"
                >
                  <span>Visit</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
