import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCDF } from '../../shared/gameData';
import type { ArcadeGameType, PlayerProfile } from '../../shared/types';
import { audioEngine } from '../../engine/audioEngine';

interface CongoGamesAppProps {
  player: PlayerProfile;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToast: (msg: string) => void;
}

type ScreenView = 'lobby' | 'whot' | 'ludo' | 'dice' | 'penalty';
type LobbyTab = 'play' | 'history';

const STAKE_PRESETS = [1_000, 2_500, 5_000, 10_000, 25_000, 50_000];

const GAME_LABELS: Record<ArcadeGameType, string> = {
  whot: 'Whot!',
  ludo: 'Ludo',
  dice: 'Matonge Dice 7',
  penalty: 'Stadium Penalty',
};

const GAME_EMOJIS: Record<ArcadeGameType, string> = {
  whot: '🃏',
  ludo: '🎲',
  dice: '🎯',
  penalty: '🥅',
};

// ==================== WHOT! DECK & RULES ====================
type WhotSuit = 'circle' | 'triangle' | 'cross' | 'square' | 'star';
type WhotCardSuit = WhotSuit | 'whot';

interface WhotCard {
  id: string;
  suit: WhotCardSuit;
  num: number;
}

const WHOT_SUIT_META: Record<
  WhotCardSuit,
  { symbol: string; label: string; bg: string; text: string; ring: string }
> = {
  circle: {
    symbol: '●',
    label: 'Circle',
    bg: 'bg-rose-600',
    text: 'text-rose-600',
    ring: 'border-rose-400',
  },
  triangle: {
    symbol: '▲',
    label: 'Triangle',
    bg: 'bg-emerald-600',
    text: 'text-emerald-600',
    ring: 'border-emerald-400',
  },
  cross: {
    symbol: '✚',
    label: 'Cross',
    bg: 'bg-blue-600',
    text: 'text-blue-600',
    ring: 'border-blue-400',
  },
  square: {
    symbol: '■',
    label: 'Square',
    bg: 'bg-amber-600',
    text: 'text-amber-600',
    ring: 'border-amber-400',
  },
  star: {
    symbol: '★',
    label: 'Star',
    bg: 'bg-purple-600',
    text: 'text-purple-600',
    ring: 'border-purple-400',
  },
  whot: {
    symbol: '♛',
    label: 'WHOT',
    bg: 'bg-slate-900',
    text: 'text-slate-900',
    ring: 'border-amber-400',
  },
};

function shuffleCards<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createWhotDeck(): WhotCard[] {
  const deck: WhotCard[] = [];
  let idx = 0;
  const pushNums = (suit: WhotSuit, nums: number[]) => {
    for (const num of nums) {
      deck.push({ id: `w_${idx++}`, suit, num });
    }
  };
  pushNums('circle', [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]);
  pushNums('triangle', [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]);
  pushNums('cross', [1, 2, 3, 5, 7, 10, 11, 13, 14]);
  pushNums('square', [1, 2, 3, 5, 7, 10, 11, 13, 14]);
  pushNums('star', [1, 2, 3, 4, 5, 7, 8]);
  for (let k = 0; k < 5; k++) {
    deck.push({ id: `w_${idx++}`, suit: 'whot', num: 20 });
  }
  return shuffleCards(deck);
}

function canPlayWhotCard(
  card: WhotCard,
  topCard: WhotCard,
  requestedSuit: WhotSuit | null,
): boolean {
  if (card.suit === 'whot') return true;
  if (requestedSuit) return card.suit === requestedSuit;
  return card.suit === topCard.suit || card.num === topCard.num;
}

function whotActionBadge(num: number): string | null {
  if (num === 1) return 'HOLD';
  if (num === 2) return '+2';
  if (num === 5) return '+3';
  if (num === 8) return 'SKIP';
  if (num === 14) return 'MKT';
  if (num === 20) return 'ANY';
  return null;
}

// ==================== LUDO BOARD GEOMETRY (15x15) ====================
const TRACK_COORDS: ReadonlyArray<readonly [number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], // 0..4 (0 = Red Start)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], // 5..10 (8 = Safe)
  [0, 7], [0, 8], // 11..12
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], // 13..17 (13 = Yellow Start)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18..23 (21 = Safe)
  [7, 14], [8, 14], // 24..25
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], // 26..30 (26 = Green Start)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31..36 (34 = Safe)
  [14, 7], [14, 6], // 37..38
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], // 39..43 (39 = Blue Start)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], // 44..49 (47 = Safe)
  [7, 0], [6, 0], // 50..51
];

const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const RED_START_IDX = 0; // CPU
const GREEN_START_IDX = 26; // Player

const RED_HOME_LANE: ReadonlyArray<readonly [number, number]> = [
  [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6],
];
const GREEN_HOME_LANE: ReadonlyArray<readonly [number, number]> = [
  [7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8],
];

const RED_YARD_SLOTS: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [1, 4], [4, 1], [4, 4],
];
const GREEN_YARD_SLOTS: ReadonlyArray<readonly [number, number]> = [
  [10, 10], [10, 13], [13, 10], [13, 13],
];

function getLudoCoord(
  side: 'player' | 'cpu',
  progress: number,
  tokenIdx: number,
): readonly [number, number] {
  if (progress < 0) {
    return side === 'player' ? GREEN_YARD_SLOTS[tokenIdx] : RED_YARD_SLOTS[tokenIdx];
  }
  if (progress <= 50) {
    const start = side === 'player' ? GREEN_START_IDX : RED_START_IDX;
    return TRACK_COORDS[(start + progress) % 52];
  }
  const laneStep = Math.min(5, progress - 51);
  return side === 'player' ? GREEN_HOME_LANE[laneStep] : RED_HOME_LANE[laneStep];
}

function getGlobalTrackIndex(side: 'player' | 'cpu', progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  const start = side === 'player' ? GREEN_START_IDX : RED_START_IDX;
  return (start + progress) % 52;
}

// Lookup map from "r,c" to track index for board coloring
const COORD_TO_TRACK = new Map<string, number>();
TRACK_COORDS.forEach(([r, c], idx) => COORD_TO_TRACK.set(`${r},${c}`, idx));

export default function CongoGamesApp({ player, apiCall, onToast }: CongoGamesAppProps) {
  const [screen, setScreen] = useState<ScreenView>('lobby');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('play');
  const [stakeCDF, setStakeCDF] = useState<number>(2_500);
  const [ludoTokenCount, setLudoTokenCount] = useState<2 | 4>(2);
  const [startingGame, setStartingGame] = useState(false);

  const stats = player.arcadeStats || {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    totalWageredCDF: 0,
    totalWonCDF: 0,
  };
  const history = player.arcadeHistory || [];

  const parsedStake = Math.max(500, Math.min(250_000, Math.floor(Number(stakeCDF) || 0)));
  const canAfford = player.balanceCDF >= parsedStake;

  // ==================== WHOT! STATE ====================
  const [whotSessionId, setWhotSessionId] = useState<string | null>(null);
  const [whotStake, setWhotStake] = useState(0);
  const [whotDeck, setWhotDeck] = useState<WhotCard[]>([]);
  const [whotDiscard, setWhotDiscard] = useState<WhotCard[]>([]);
  const [whotPlayerHand, setWhotPlayerHand] = useState<WhotCard[]>([]);
  const [whotCpuHand, setWhotCpuHand] = useState<WhotCard[]>([]);
  const [whotTurn, setWhotTurn] = useState<'player' | 'cpu'>('player');
  const [whotReqSuit, setWhotReqSuit] = useState<WhotSuit | null>(null);
  const [whotPendingSuitPick, setWhotPendingSuitPick] = useState(false);
  const [whotStatus, setWhotStatus] = useState('Tap any matching card or draw from market.');
  const [whotOutcome, setWhotOutcome] = useState<{
    result: 'win' | 'loss';
    payoutCDF: number;
    summary: string;
  } | null>(null);
  const whotSettlingRef = useRef(false);

  // ==================== LUDO STATE ====================
  const [ludoSessionId, setLudoSessionId] = useState<string | null>(null);
  const [ludoStake, setLudoStake] = useState(0);
  const [ludoPlayerTokens, setLudoPlayerTokens] = useState<number[]>([-1, -1]);
  const [ludoCpuTokens, setLudoCpuTokens] = useState<number[]>([-1, -1]);
  const [ludoTurn, setLudoTurn] = useState<'player' | 'cpu'>('player');
  const [ludoDice, setLudoDice] = useState<number | null>(null);
  const [ludoNeedsMove, setLudoNeedsMove] = useState(false);
  const [ludoRolling, setLudoRolling] = useState(false);
  const [ludoStatus, setLudoStatus] = useState('Roll the dice! Need 6 to leave yard.');
  const [ludoOutcome, setLudoOutcome] = useState<{
    result: 'win' | 'loss';
    payoutCDF: number;
    summary: string;
  } | null>(null);
  const ludoSettlingRef = useRef(false);

  // ==================== DICE 7 STATE ====================
  const [dicePick, setDicePick] = useState<'under' | 'seven' | 'over'>('over');
  const [diceBusy, setDiceBusy] = useState(false);
  const [diceResult, setDiceResult] = useState<{
    die1: number;
    die2: number;
    total: number;
    won: boolean;
    payoutCDF: number;
  } | null>(null);

  // ==================== PENALTY STATE ====================
  const [penaltyPicks, setPenaltyPicks] = useState<Array<'left' | 'center' | 'right'>>([
    'left',
    'center',
    'right',
  ]);
  const [penaltyBusy, setPenaltyBusy] = useState(false);
  const [penaltyResult, setPenaltyResult] = useState<{
    kicks: Array<{ shot: string; keeper: string; scored: boolean }>;
    goals: number;
    won: boolean;
    payoutCDF: number;
  } | null>(null);

  // -------------------- START WHOT! --------------------
  const startWhotMatch = async () => {
    if (startingGame) return;
    if (!canAfford) {
      onToast('Not enough virtual CDF for this bet!');
      return;
    }
    setStartingGame(true);
    const res = await apiCall('/api/games/start', { gameType: 'whot', stakeCDF: parsedStake });
    setStartingGame(false);
    if (!res?.sessionId) {
      onToast(res?.error || 'Could not start Whot! match');
      return;
    }

    audioEngine.playClick();
    const deck = createWhotDeck();
    const pHand = deck.splice(0, 6);
    const cHand = deck.splice(0, 6);
    const starterIdx = deck.findIndex(
      (c) => c.suit !== 'whot' && ![1, 2, 5, 8, 14].includes(c.num),
    );
    const starter = deck.splice(starterIdx >= 0 ? starterIdx : 0, 1)[0];

    whotSettlingRef.current = false;
    setWhotSessionId(res.sessionId);
    setWhotStake(parsedStake);
    setWhotDeck(deck);
    setWhotDiscard([starter]);
    setWhotPlayerHand(pHand);
    setWhotCpuHand(cHand);
    setWhotTurn('player');
    setWhotReqSuit(null);
    setWhotPendingSuitPick(false);
    setWhotOutcome(null);
    setWhotStatus(`Match live (${formatCDF(parsedStake)} bet). Your turn!`);
    setScreen('whot');
  };

  const settleTableMatch = async (
    game: 'whot' | 'ludo',
    sessionId: string,
    result: 'win' | 'loss' | 'forfeit',
    summary: string,
  ) => {
    const res = await apiCall('/api/games/settle', { sessionId, result, summary });
    if (game === 'whot') {
      setWhotOutcome({
        result: result === 'win' ? 'win' : 'loss',
        payoutCDF: res?.payoutCDF || 0,
        summary,
      });
    } else {
      setLudoOutcome({
        result: result === 'win' ? 'win' : 'loss',
        payoutCDF: res?.payoutCDF || 0,
        summary,
      });
    }
    if (result === 'win') {
      audioEngine.playCashRegister();
      onToast(`🏆 Won +${formatCDF(res?.payoutCDF || 0)} in ${GAME_LABELS[game]}!`);
    }
  };

  // Recycle deck helper for Whot
  const drawFromWhotDeck = (
    count: number,
    curDeck: WhotCard[],
    curDiscard: WhotCard[],
  ): { drawn: WhotCard[]; nextDeck: WhotCard[]; nextDiscard: WhotCard[] } => {
    let deck = [...curDeck];
    let discard = [...curDiscard];
    const drawn: WhotCard[] = [];
    for (let i = 0; i < count; i++) {
      if (deck.length === 0 && discard.length > 1) {
        const top = discard[discard.length - 1];
        deck = shuffleCards(discard.slice(0, -1));
        discard = [top];
      }
      if (deck.length === 0) break;
      drawn.push(deck.shift()!);
    }
    return { drawn, nextDeck: deck, nextDiscard: discard };
  };

  const applyWhotPlay = (
    actor: 'player' | 'cpu',
    card: WhotCard,
    chosenSuitForWhot?: WhotSuit,
  ) => {
    const actorHand = actor === 'player' ? [...whotPlayerHand] : [...whotCpuHand];
    const oppHand = actor === 'player' ? [...whotCpuHand] : [...whotPlayerHand];
    const idx = actorHand.findIndex((c) => c.id === card.id);
    if (idx < 0) return;

    actorHand.splice(idx, 1);
    let nextDeck = [...whotDeck];
    let nextDiscard = [...whotDiscard, card];
    let nextReqSuit: WhotSuit | null = null;
    let nextTurn: 'player' | 'cpu' = actor === 'player' ? 'cpu' : 'player';
    let msg = '';

    const actorLabel = actor === 'player' ? 'You' : 'Rival';

    if (actorHand.length === 0) {
      if (actor === 'player') {
        setWhotPlayerHand([]);
      } else {
        setWhotCpuHand([]);
      }
      setWhotDiscard(nextDiscard);
      setWhotDeck(nextDeck);
      if (whotSessionId && !whotSettlingRef.current) {
        whotSettlingRef.current = true;
        const result = actor === 'player' ? 'win' : 'loss';
        const summary =
          actor === 'player'
            ? `Checkmate! Won with ${oppHand.length} rival cards left`
            : `Rival cleared hand (${actorHand.length === 0 && whotPlayerHand.length} left)`;
        void settleTableMatch(
          'whot',
          whotSessionId,
          result,
          actor === 'player'
            ? `Won Whot! (${oppHand.length} CPU cards left)`
            : `Lost Whot! (${oppHand.length} cards left)`,
        );
      }
      return;
    }

    if (card.suit === 'whot') {
      nextReqSuit = chosenSuitForWhot || 'circle';
      msg = `${actorLabel} played WHOT 20 → called ${WHOT_SUIT_META[nextReqSuit].symbol} ${WHOT_SUIT_META[nextReqSuit].label}!`;
    } else if (card.num === 1) {
      nextTurn = actor;
      msg = `${actorLabel} played 1 (Hold On) — plays again!`;
    } else if (card.num === 8) {
      nextTurn = actor;
      msg = `${actorLabel} played 8 (Suspension) — opponent skipped!`;
    } else if (card.num === 2) {
      const res = drawFromWhotDeck(2, nextDeck, nextDiscard);
      oppHand.push(...res.drawn);
      nextDeck = res.nextDeck;
      nextDiscard = res.nextDiscard;
      nextTurn = actor;
      msg = `${actorLabel} played 2 (Pick Two)! Opponent draws ${res.drawn.length}.`;
    } else if (card.num === 5) {
      const res = drawFromWhotDeck(3, nextDeck, nextDiscard);
      oppHand.push(...res.drawn);
      nextDeck = res.nextDeck;
      nextDiscard = res.nextDiscard;
      nextTurn = actor;
      msg = `${actorLabel} played 5 (Pick Three)! Opponent draws ${res.drawn.length}.`;
    } else if (card.num === 14) {
      const res = drawFromWhotDeck(1, nextDeck, nextDiscard);
      oppHand.push(...res.drawn);
      nextDeck = res.nextDeck;
      nextDiscard = res.nextDiscard;
      nextTurn = actor;
      msg = `${actorLabel} called General Market (14)! Opponent draws 1.`;
    } else {
      msg = `${actorLabel} played ${WHOT_SUIT_META[card.suit].symbol} ${card.num}.`;
    }

    if (actor === 'player') {
      setWhotPlayerHand(actorHand);
      setWhotCpuHand(oppHand);
    } else {
      setWhotCpuHand(actorHand);
      setWhotPlayerHand(oppHand);
    }
    setWhotDeck(nextDeck);
    setWhotDiscard(nextDiscard);
    setWhotReqSuit(nextReqSuit);
    setWhotTurn(nextTurn);
    setWhotStatus(msg);
  };

  const handlePlayerWhotCardClick = (card: WhotCard) => {
    if (screen !== 'whot' || whotTurn !== 'player' || whotOutcome || whotPendingSuitPick) return;
    const topCard = whotDiscard[whotDiscard.length - 1];
    if (!topCard || !canPlayWhotCard(card, topCard, whotReqSuit)) return;

    audioEngine.playClick();
    if (card.suit === 'whot') {
      setWhotPendingSuitPick(true);
      // Store selected card temporarily by moving it to the end or matching id; use first whot card in hand
      setWhotStatus('Pick which shape you want next!');
      return;
    }
    applyWhotPlay('player', card);
  };

  const handlePlayerPickWhotSuit = (suit: WhotSuit) => {
    const whotCard = whotPlayerHand.find((c) => c.suit === 'whot');
    setWhotPendingSuitPick(false);
    if (!whotCard) return;
    audioEngine.playClick();
    applyWhotPlay('player', whotCard, suit);
  };

  const handlePlayerWhotDraw = () => {
    if (screen !== 'whot' || whotTurn !== 'player' || whotOutcome || whotPendingSuitPick) return;
    audioEngine.playClick();
    const res = drawFromWhotDeck(1, whotDeck, whotDiscard);
    if (res.drawn.length === 0) {
      // Stalemate: lowest total hand wins
      const pSum = whotPlayerHand.reduce((s, c) => s + c.num, 0);
      const cSum = whotCpuHand.reduce((s, c) => s + c.num, 0);
      const result = pSum <= cSum ? 'win' : 'loss';
      if (whotSessionId && !whotSettlingRef.current) {
        whotSettlingRef.current = true;
        void settleTableMatch('whot', whotSessionId, result, `Deck empty (${pSum} vs ${cSum} pts)`);
      }
      return;
    }
    setWhotPlayerHand([...whotPlayerHand, ...res.drawn]);
    setWhotDeck(res.nextDeck);
    setWhotDiscard(res.nextDiscard);
    setWhotTurn('cpu');
    setWhotStatus(`You drew ${WHOT_SUIT_META[res.drawn[0].suit].symbol} ${res.drawn[0].num}. Rival's turn...`);
  };

  // CPU Turn for Whot!
  useEffect(() => {
    if (screen !== 'whot' || whotTurn !== 'cpu' || whotOutcome) return;
    const timer = window.setTimeout(() => {
      const topCard = whotDiscard[whotDiscard.length - 1];
      if (!topCard) return;
      const playable = whotCpuHand.filter((c) => canPlayWhotCard(c, topCard, whotReqSuit));
      if (playable.length > 0) {
        // Smart priority: attack/action cards first, non-whot before whot
        const sorted = [...playable].sort((a, b) => {
          const score = (c: WhotCard) =>
            c.suit === 'whot' ? 1 : [2, 5, 14, 1, 8].includes(c.num) ? 10 : 5;
          return score(b) - score(a);
        });
        const pick = sorted[0];
        let bestSuit: WhotSuit = 'circle';
        if (pick.suit === 'whot') {
          const counts: Record<WhotSuit, number> = {
            circle: 0,
            triangle: 0,
            cross: 0,
            square: 0,
            star: 0,
          };
          for (const c of whotCpuHand) {
            if (c.id !== pick.id && c.suit !== 'whot') counts[c.suit]++;
          }
          bestSuit = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as WhotSuit) || 'circle';
        }
        audioEngine.playClick();
        applyWhotPlay('cpu', pick, bestSuit);
      } else {
        const res = drawFromWhotDeck(1, whotDeck, whotDiscard);
        if (res.drawn.length === 0) {
          const pSum = whotPlayerHand.reduce((s, c) => s + c.num, 0);
          const cSum = whotCpuHand.reduce((s, c) => s + c.num, 0);
          const result = pSum <= cSum ? 'win' : 'loss';
          if (whotSessionId && !whotSettlingRef.current) {
            whotSettlingRef.current = true;
            void settleTableMatch('whot', whotSessionId, result, `Deck empty (${pSum} vs ${cSum} pts)`);
          }
          return;
        }
        setWhotCpuHand([...whotCpuHand, ...res.drawn]);
        setWhotDeck(res.nextDeck);
        setWhotDiscard(res.nextDiscard);
        setWhotTurn('player');
        setWhotStatus('Rival had no play and drew 1 card. Your turn!');
      }
    }, 680);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, whotTurn, whotOutcome, whotCpuHand, whotDiscard, whotReqSuit, whotDeck]);

  // -------------------- START LUDO --------------------
  const startLudoMatch = async () => {
    if (startingGame) return;
    if (!canAfford) {
      onToast('Not enough virtual CDF for this bet!');
      return;
    }
    setStartingGame(true);
    const res = await apiCall('/api/games/start', { gameType: 'ludo', stakeCDF: parsedStake });
    setStartingGame(false);
    if (!res?.sessionId) {
      onToast(res?.error || 'Could not start Ludo match');
      return;
    }

    audioEngine.playClick();
    ludoSettlingRef.current = false;
    setLudoSessionId(res.sessionId);
    setLudoStake(parsedStake);
    setLudoPlayerTokens(Array(ludoTokenCount).fill(-1));
    setLudoCpuTokens(Array(ludoTokenCount).fill(-1));
    setLudoTurn('player');
    setLudoDice(null);
    setLudoNeedsMove(false);
    setLudoRolling(false);
    setLudoOutcome(null);
    setLudoStatus(`Ludo (${ludoTokenCount}v${ludoTokenCount}) live! Tap Roll Dice to start.`);
    setScreen('ludo');
  };

  const getLegalLudoIndices = (tokens: number[], roll: number): number[] => {
    const indices: number[] = [];
    tokens.forEach((pos, idx) => {
      if (pos === -1) {
        if (roll === 6) indices.push(idx);
      } else if (pos < 56 && pos + roll <= 56) {
        indices.push(idx);
      }
    });
    return indices;
  };

  const executeLudoMove = (
    actor: 'player' | 'cpu',
    tokenIdx: number,
    roll: number,
    curPlayer: number[],
    curCpu: number[],
  ) => {
    const mine = actor === 'player' ? [...curPlayer] : [...curCpu];
    const opp = actor === 'player' ? [...curCpu] : [...curPlayer];

    const oldPos = mine[tokenIdx];
    const nextPos = oldPos === -1 ? 0 : oldPos + roll;
    mine[tokenIdx] = nextPos;

    let captured = false;
    const globalIdx = getGlobalTrackIndex(actor, nextPos);
    if (globalIdx !== null && !SAFE_TRACK_INDICES.has(globalIdx)) {
      for (let i = 0; i < opp.length; i++) {
        const oppGlobal = getGlobalTrackIndex(actor === 'player' ? 'cpu' : 'player', opp[i]);
        if (oppGlobal === globalIdx) {
          opp[i] = -1;
          captured = true;
        }
      }
    }

    const nextPlayer = actor === 'player' ? mine : opp;
    const nextCpu = actor === 'player' ? opp : mine;
    setLudoPlayerTokens(nextPlayer);
    setLudoCpuTokens(nextCpu);
    setLudoNeedsMove(false);
    setLudoDice(null);

    const reachedHome = nextPos === 56;
    const allDone = mine.every((p) => p === 56);

    if (allDone) {
      if (ludoSessionId && !ludoSettlingRef.current) {
        ludoSettlingRef.current = true;
        const pDone = nextPlayer.filter((p) => p === 56).length;
        const cDone = nextCpu.filter((p) => p === 56).length;
        const summary =
          actor === 'player'
            ? `Green finished all ${mine.length} tokens (${pDone}-${cDone})`
            : `Red finished first (${pDone}-${cDone})`;
        void settleTableMatch('ludo', ludoSessionId, actor === 'player' ? 'win' : 'loss', summary);
      }
      return;
    }

    const bonusTurn = roll === 6 || captured || reachedHome;
    const nextTurn: 'player' | 'cpu' = bonusTurn ? actor : actor === 'player' ? 'cpu' : 'player';
    setLudoTurn(nextTurn);

    const who = actor === 'player' ? 'You' : 'Red CPU';
    if (captured) {
      audioEngine.playCoinSound();
      setLudoStatus(`💥 ${who} captured a rival token! Bonus roll!`);
    } else if (reachedHome) {
      audioEngine.playCoinSound();
      setLudoStatus(`🏠 ${who} brought a token Home! Bonus roll!`);
    } else if (oldPos === -1) {
      setLudoStatus(`${who} deployed token #${tokenIdx + 1} onto the track! Roll again!`);
    } else if (bonusTurn) {
      setLudoStatus(`🎲 ${who} rolled a 6 and moved +6! Bonus roll!`);
    } else {
      setLudoStatus(
        nextTurn === 'player'
          ? `Red moved +${roll}. Your turn to roll!`
          : `Moved +${roll}. Red CPU thinking...`,
      );
    }
  };

  const handlePlayerLudoRoll = () => {
    if (
      screen !== 'ludo' ||
      ludoTurn !== 'player' ||
      ludoNeedsMove ||
      ludoRolling ||
      ludoOutcome
    ) {
      return;
    }
    audioEngine.playClick();
    setLudoRolling(true);
    window.setTimeout(() => {
      const roll = Math.floor(Math.random() * 6) + 1;
      setLudoRolling(false);
      setLudoDice(roll);
      const legal = getLegalLudoIndices(ludoPlayerTokens, roll);
      if (legal.length === 0) {
        setLudoNeedsMove(false);
        setLudoTurn('cpu');
        setLudoStatus(`Rolled ${roll} — no legal moves. Red CPU's turn!`);
      } else if (legal.length === 1) {
        // Auto-step single obvious move after brief beat so pace feels snappy
        setLudoNeedsMove(true);
        setLudoStatus(`Rolled ${roll}! Tap token #${legal[0] + 1} (or tap Move).`);
      } else {
        setLudoNeedsMove(true);
        setLudoStatus(`Rolled ${roll}! Tap a glowing green token to move.`);
      }
    }, 320);
  };

  // CPU Turn for Ludo
  useEffect(() => {
    if (screen !== 'ludo' || ludoTurn !== 'cpu' || ludoOutcome) return;
    const timer = window.setTimeout(() => {
      const roll = Math.floor(Math.random() * 6) + 1;
      const legal = getLegalLudoIndices(ludoCpuTokens, roll);
      if (legal.length === 0) {
        setLudoTurn('player');
        setLudoDice(null);
        setLudoStatus(`Red CPU rolled ${roll} (no move). Your turn!`);
        return;
      }
      // Smart CPU choice: capture > reach home > deploy out of yard > advance furthest
      let chosen = legal[0];
      let bestScore = -999;
      for (const idx of legal) {
        const oldPos = ludoCpuTokens[idx];
        const nextPos = oldPos === -1 ? 0 : oldPos + roll;
        let sc = nextPos;
        const gIdx = getGlobalTrackIndex('cpu', nextPos);
        if (gIdx !== null && !SAFE_TRACK_INDICES.has(gIdx)) {
          const hitsPlayer = ludoPlayerTokens.some(
            (pp) => getGlobalTrackIndex('player', pp) === gIdx,
          );
          if (hitsPlayer) sc += 250;
        }
        if (nextPos === 56) sc += 180;
        if (oldPos === -1) sc += 90;
        if (gIdx !== null && SAFE_TRACK_INDICES.has(gIdx)) sc += 30;
        if (sc > bestScore) {
          bestScore = sc;
          chosen = idx;
        }
      }
      audioEngine.playClick();
      executeLudoMove('cpu', chosen, roll, ludoPlayerTokens, ludoCpuTokens);
    }, 700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, ludoTurn, ludoOutcome, ludoCpuTokens, ludoPlayerTokens]);

  const forfeitAndExit = async (game: 'whot' | 'ludo') => {
    if (game === 'whot') {
      if (whotSessionId && !whotOutcome && !whotSettlingRef.current) {
        whotSettlingRef.current = true;
        await apiCall('/api/games/settle', {
          sessionId: whotSessionId,
          result: 'forfeit',
          summary: 'Left Whot! table early',
        });
      }
      setWhotSessionId(null);
      setWhotOutcome(null);
    } else {
      if (ludoSessionId && !ludoOutcome && !ludoSettlingRef.current) {
        ludoSettlingRef.current = true;
        await apiCall('/api/games/settle', {
          sessionId: ludoSessionId,
          result: 'forfeit',
          summary: 'Left Ludo board early',
        });
      }
      setLudoSessionId(null);
      setLudoOutcome(null);
    }
    setScreen('lobby');
  };

  // -------------------- DICE 7 ACTION --------------------
  const rollMatongeDice = async () => {
    if (diceBusy) return;
    if (!canAfford) {
      onToast('Not enough virtual CDF for this bet!');
      return;
    }
    audioEngine.playClick();
    setDiceBusy(true);
    setDiceResult(null);
    const res = await apiCall('/api/games/dice', { pick: dicePick, stakeCDF: parsedStake });
    setDiceBusy(false);
    if (!res?.total) {
      onToast(res?.error || 'Could not roll dice');
      return;
    }
    setDiceResult({
      die1: res.die1,
      die2: res.die2,
      total: res.total,
      won: res.won,
      payoutCDF: res.payoutCDF,
    });
    if (res.won) {
      audioEngine.playCashRegister();
      onToast(`🎯 Rolled ${res.total}! Won +${formatCDF(res.payoutCDF)}!`);
    }
  };

  // -------------------- STADIUM PENALTY ACTION --------------------
  const shootPenalties = async () => {
    if (penaltyBusy) return;
    if (!canAfford) {
      onToast('Not enough virtual CDF for this bet!');
      return;
    }
    audioEngine.playClick();
    setPenaltyBusy(true);
    setPenaltyResult(null);
    const res = await apiCall('/api/games/penalty', {
      directions: penaltyPicks,
      stakeCDF: parsedStake,
    });
    setPenaltyBusy(false);
    if (!res?.kicks) {
      onToast(res?.error || 'Could not take kicks');
      return;
    }
    setPenaltyResult({
      kicks: res.kicks,
      goals: res.goals,
      won: res.won,
      payoutCDF: res.payoutCDF,
    });
    if (res.won) {
      audioEngine.playCashRegister();
      onToast(`🥅 ${res.goals}/3 goals! Won +${formatCDF(res.payoutCDF)}!`);
    }
  };

  const legalLudoMoves = useMemo(() => {
    if (ludoTurn !== 'player' || !ludoNeedsMove || !ludoDice) return new Set<number>();
    return new Set(getLegalLudoIndices(ludoPlayerTokens, ludoDice));
  }, [ludoTurn, ludoNeedsMove, ludoDice, ludoPlayerTokens]);

  // ==================== SHARED STAKE SELECTOR ====================
  const renderStakePicker = () => (
    <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-emerald-500/25 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-slate-300">🪙 Virtual Bet (CDF)</span>
        <span className="font-mono-num font-extrabold text-amber-300">
          {formatCDF(parsedStake)}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {STAKE_PRESETS.map((amt) => (
          <button
            key={amt}
            type="button"
            onClick={() => setStakeCDF(amt)}
            className={`min-h-[34px] rounded-xl text-[10px] font-bold font-mono-num transition ${
              parsedStake === amt
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {amt >= 1000 ? `${amt / 1000}k` : amt}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={500}
          max={250000}
          step={500}
          value={stakeCDF}
          onChange={(e) => setStakeCDF(Number(e.target.value))}
          className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono-num text-white"
          aria-label="Custom virtual bet CDF"
        />
        <span className="text-[10px] text-slate-400 font-semibold shrink-0">
          {canAfford ? '✅ Ready' : '⚠️ Low CDF'}
        </span>
      </div>
    </div>
  );

  // ==================== RENDER LOBBY ====================
  if (screen === 'lobby') {
    return (
      <div className="space-y-3">
        {/* Wallet & Arcade Stats Banner */}
        <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-900/90 via-slate-900 to-amber-950/60 border border-emerald-500/35 space-y-2 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                🎮 Congo Games Arcade
              </div>
              <div className="text-base font-extrabold text-white font-mono-num">
                {formatCDF(player.balanceCDF)}
              </div>
            </div>
            <div className="text-right text-[10px] text-slate-300 font-mono-num">
              <div className="font-bold text-amber-300">
                🏆 {stats.wins}W · {stats.losses}L
              </div>
              <div>Won: {formatCDF(stats.totalWonCDF)}</div>
            </div>
          </div>
          <div className="text-[10px] text-emerald-200/80">
            Play Whot!, Ludo, Dice & Penalty using virtual CDF coins only.
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setLobbyTab('play')}
            className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
              lobbyTab === 'play'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            🎮 Play & Bet
          </button>
          <button
            type="button"
            onClick={() => setLobbyTab('history')}
            className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
              lobbyTab === 'history'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            📜 Matches ({history.length})
          </button>
        </div>

        {lobbyTab === 'play' ? (
          <div className="space-y-2.5">
            {renderStakePicker()}

            {/* Game 1: WHOT! */}
            <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/40 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <span>🃏</span>
                    <span>Whot! Card Table</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    Classic Hold On (1), Pick 2/3, General Market (14) & Whot 20 vs Smart Rival.
                  </p>
                </div>
                <span className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold font-mono-num shrink-0">
                  1.9x
                </span>
              </div>
              <button
                type="button"
                disabled={startingGame || !canAfford}
                onClick={startWhotMatch}
                className="w-full min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs transition"
              >
                {startingGame ? 'Dealing cards...' : `Deal Whot! · Win ${formatCDF(Math.round(parsedStake * 1.9))}`}
              </button>
            </div>

            {/* Game 2: LUDO */}
            <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-950/60 via-slate-900 to-slate-950 border border-amber-500/40 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <span>🎲</span>
                    <span>Congo Ludo Board</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    Race tokens around the board, capture rivals on unsafe tiles, reach center Home!
                  </p>
                </div>
                <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-[10px] font-bold font-mono-num shrink-0">
                  1.9x
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLudoTokenCount(2)}
                  className={`min-h-[34px] rounded-xl text-[10px] font-bold ${
                    ludoTokenCount === 2
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  ⚡ Blitz (2 Tokens)
                </button>
                <button
                  type="button"
                  onClick={() => setLudoTokenCount(4)}
                  className={`min-h-[34px] rounded-xl text-[10px] font-bold ${
                    ludoTokenCount === 4
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  👑 Classic (4 Tokens)
                </button>
              </div>
              <button
                type="button"
                disabled={startingGame || !canAfford}
                onClick={startLudoMatch}
                className="w-full min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-extrabold text-xs transition"
              >
                {startingGame ? 'Setting board...' : `Play Ludo · Win ${formatCDF(Math.round(parsedStake * 1.9))}`}
              </button>
            </div>

            {/* Quick Mini-Games Row: Dice 7 + Penalty */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDiceResult(null);
                  setScreen('dice');
                }}
                className="p-3 rounded-2xl bg-slate-900 border border-sky-500/35 hover:border-sky-400 text-left space-y-1 transition"
              >
                <div className="text-xl">🎯</div>
                <div className="text-xs font-extrabold text-white">Matonge Dice 7</div>
                <div className="text-[10px] text-sky-300 font-bold">Up to 4.5x CDF</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPenaltyResult(null);
                  setScreen('penalty');
                }}
                className="p-3 rounded-2xl bg-slate-900 border border-violet-500/35 hover:border-violet-400 text-left space-y-1 transition"
              >
                <div className="text-xl">🥅</div>
                <div className="text-xs font-extrabold text-white">Stadium Penalty</div>
                <div className="text-[10px] text-violet-300 font-bold">Up to 2.6x CDF</div>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {history.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                No Congo Games matches played yet. Pick Whot!, Ludo, Dice, or Penalty to start!
              </div>
            ) : (
              history.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{GAME_EMOJIS[m.gameType]}</span>
                      <span>{GAME_LABELS[m.gameType]}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{m.summary}</div>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <div
                      className={`text-xs font-extrabold ${
                        m.result === 'win' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {m.result === 'win' ? `+${formatCDF(m.payoutCDF)}` : `-${formatCDF(m.stakeCDF)}`}
                    </div>
                    <div className="text-[9px] uppercase text-slate-500 font-bold">{m.result}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER WHOT! TABLE ====================
  if (screen === 'whot') {
    const topCard = whotDiscard[whotDiscard.length - 1];
    const effectiveSuit: WhotCardSuit = whotReqSuit || topCard?.suit || 'circle';

    return (
      <div className="space-y-2.5">
        {/* Top Table HUD */}
        <div className="p-2.5 rounded-2xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] text-emerald-300 font-bold uppercase">
              🃏 Whot! · Bet {formatCDF(whotStake)}
            </div>
            <div className="text-xs font-extrabold text-white">
              Rival Hand: {whotCpuHand.length} cards
            </div>
          </div>
          <button
            type="button"
            onClick={() => forfeitAndExit('whot')}
            className="min-h-[34px] px-2.5 rounded-xl bg-slate-900/90 border border-white/10 text-[10px] font-bold text-slate-200"
          >
            {whotOutcome ? '← Games' : 'Forfeit'}
          </button>
        </div>

        {/* Rival Card Backs Strip */}
        <div className="flex items-center justify-center gap-1 py-1 overflow-hidden">
          {whotCpuHand.slice(0, 10).map((c) => (
            <div
              key={c.id}
              className="w-7 h-10 rounded-lg bg-gradient-to-br from-rose-900 to-slate-950 border border-amber-400/50 flex items-center justify-center text-[10px] text-amber-300 font-bold shadow"
            >
              ♛
            </div>
          ))}
          {whotCpuHand.length > 10 && (
            <span className="text-[10px] font-bold text-amber-300 ml-1">
              +{whotCpuHand.length - 10}
            </span>
          )}
        </div>

        {/* Felt Table Center: Market Pile + Discard Pile */}
        <div className="p-3 rounded-2xl bg-[#0F5132] border-2 border-emerald-400/35 shadow-inner space-y-2.5">
          <div className="flex items-center justify-center gap-4">
            {/* Market Draw Pile */}
            <button
              type="button"
              disabled={whotTurn !== 'player' || !!whotOutcome || whotPendingSuitPick}
              onClick={handlePlayerWhotDraw}
              className="w-[74px] h-[102px] rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border-2 border-amber-400/70 shadow-lg flex flex-col items-center justify-center gap-1 hover:scale-105 active:scale-95 disabled:opacity-50 transition-transform"
            >
              <span className="text-xl">🃏</span>
              <span className="text-[10px] font-extrabold text-amber-300">MARKET</span>
              <span className="text-[10px] font-mono-num text-slate-300">({whotDeck.length})</span>
            </button>

            {/* Active Discard Card */}
            {topCard && (
              <div className="w-[78px] h-[106px] rounded-2xl bg-amber-50 border-2 border-white shadow-xl p-1.5 flex flex-col justify-between">
                <div className={`text-xs font-extrabold leading-none ${WHOT_SUIT_META[topCard.suit].text}`}>
                  {topCard.num}
                </div>
                <div className="flex flex-col items-center justify-center">
                  <span className={`text-2xl leading-none ${WHOT_SUIT_META[topCard.suit].text}`}>
                    {WHOT_SUIT_META[topCard.suit].symbol}
                  </span>
                  {whotActionBadge(topCard.num) && (
                    <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[8px] font-extrabold">
                      {whotActionBadge(topCard.num)}
                    </span>
                  )}
                </div>
                <div className={`text-[10px] font-bold text-right leading-none ${WHOT_SUIT_META[topCard.suit].text}`}>
                  {WHOT_SUIT_META[topCard.suit].symbol}
                </div>
              </div>
            )}
          </div>

          {/* Requested Suit Pill */}
          <div className="text-center text-[11px] font-bold text-emerald-100">
            Active Shape:{' '}
            <span className="px-2 py-0.5 rounded-lg bg-slate-950/75 text-amber-300">
              {WHOT_SUIT_META[effectiveSuit].symbol} {WHOT_SUIT_META[effectiveSuit].label}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-slate-950/70 text-[11px] text-center font-semibold text-white">
            {whotStatus}
          </div>
        </div>

        {/* WHOT 20 Suit Picker Modal */}
        {whotPendingSuitPick && (
          <div className="p-3 rounded-2xl bg-slate-900 border-2 border-amber-400 space-y-2">
            <div className="text-xs font-extrabold text-amber-300 text-center">
              ♛ WHOT 20! Choose Next Shape:
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {(['circle', 'triangle', 'cross', 'square', 'star'] as WhotSuit[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handlePlayerPickWhotSuit(s)}
                  className={`min-h-[46px] rounded-xl ${WHOT_SUIT_META[s].bg} text-white font-extrabold flex flex-col items-center justify-center text-base shadow hover:brightness-110`}
                >
                  <span>{WHOT_SUIT_META[s].symbol}</span>
                  <span className="text-[8px] uppercase">{WHOT_SUIT_META[s].label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Outcome Card or Player Hand */}
        {whotOutcome ? (
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 text-center ${
              whotOutcome.result === 'win'
                ? 'bg-emerald-950/90 border-emerald-400'
                : 'bg-rose-950/90 border-rose-400'
            }`}
          >
            <div className="text-lg font-extrabold text-white">
              {whotOutcome.result === 'win' ? '🏆 YOU WON WHOT!' : '😔 RIVAL WON'}
            </div>
            <div className="text-xs text-slate-200">{whotOutcome.summary}</div>
            {whotOutcome.result === 'win' && (
              <div className="text-base font-extrabold font-mono-num text-amber-300">
                +{formatCDF(whotOutcome.payoutCDF)}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canAfford || startingGame}
                onClick={startWhotMatch}
                className="min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold disabled:opacity-45"
              >
                🔄 Play Again
              </button>
              <button
                type="button"
                onClick={() => setScreen('lobby')}
                className="min-h-[40px] rounded-xl bg-slate-800 text-white text-xs font-bold"
              >
                ← Back to Games
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>Your Hand ({whotPlayerHand.length})</span>
              <span className={whotTurn === 'player' ? 'text-emerald-400' : 'text-amber-300'}>
                {whotTurn === 'player' ? '● Your Turn' : '⏳ Rival Thinking...'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 justify-center">
              {whotPlayerHand.map((card) => {
                const playable =
                  whotTurn === 'player' &&
                  !whotPendingSuitPick &&
                  !!topCard &&
                  canPlayWhotCard(card, topCard, whotReqSuit);
                const meta = WHOT_SUIT_META[card.suit];
                const badge = whotActionBadge(card.num);
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!playable}
                    onClick={() => handlePlayerWhotCardClick(card)}
                    className={`w-[58px] h-[82px] rounded-xl bg-amber-50 p-1 flex flex-col justify-between border-2 transition-transform ${
                      playable
                        ? `${meta.ring} ring-2 ring-amber-300 -translate-y-0.5 shadow-lg hover:scale-105 cursor-pointer`
                        : 'border-slate-300 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className={`text-[11px] font-extrabold leading-none ${meta.text}`}>
                      {card.num}
                    </div>
                    <div className="flex flex-col items-center">
                      <span className={`text-lg leading-none ${meta.text}`}>{meta.symbol}</span>
                      {badge && (
                        <span className="mt-0.5 px-1 rounded bg-slate-900 text-amber-300 text-[7px] font-extrabold">
                          {badge}
                        </span>
                      )}
                    </div>
                    <div className={`text-[9px] font-bold text-right leading-none ${meta.text}`}>
                      {meta.symbol}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER LUDO BOARD ====================
  if (screen === 'ludo') {
    const pHome = ludoPlayerTokens.filter((p) => p === 56).length;
    const cHome = ludoCpuTokens.filter((p) => p === 56).length;

    return (
      <div className="space-y-2">
        {/* Ludo HUD */}
        <div className="p-2 rounded-2xl bg-slate-900 border border-amber-500/35 flex items-center justify-between gap-2">
          <div className="text-[11px]">
            <div className="font-extrabold text-amber-300">
              🎲 Ludo · Bet {formatCDF(ludoStake)}
            </div>
            <div className="text-slate-300 font-mono-num">
              🟢 You {pHome}/{ludoPlayerTokens.length} · 🔴 CPU {cHome}/{ludoCpuTokens.length}
            </div>
          </div>
          <button
            type="button"
            onClick={() => forfeitAndExit('ludo')}
            className="min-h-[34px] px-2.5 rounded-xl bg-slate-800 text-[10px] font-bold text-slate-200"
          >
            {ludoOutcome ? '← Games' : 'Forfeit'}
          </button>
        </div>

        {/* 15x15 Ludo Board */}
        <div className="p-1.5 rounded-2xl bg-slate-950 border border-slate-700 shadow-inner">
          <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-[1px] aspect-square w-full bg-slate-800 rounded-lg overflow-hidden">
            {Array.from({ length: 225 }, (_, cellIdx) => {
              const r = Math.floor(cellIdx / 15);
              const c = cellIdx % 15;
              const key = `${r},${c}`;

              // Determine square appearance
              let cellCls = 'bg-slate-100 text-slate-600';
              let marker = '';

              if (r <= 5 && c <= 5) {
                const inner = r >= 1 && r <= 4 && c >= 1 && c <= 4;
                cellCls = inner ? 'bg-rose-100' : 'bg-rose-600';
              } else if (r <= 5 && c >= 9) {
                const inner = r >= 1 && r <= 4 && c >= 10 && c <= 13;
                cellCls = inner ? 'bg-amber-100' : 'bg-amber-500';
              } else if (r >= 9 && c <= 5) {
                const inner = r >= 10 && r <= 13 && c >= 1 && c <= 4;
                cellCls = inner ? 'bg-sky-100' : 'bg-sky-600';
              } else if (r >= 9 && c >= 9) {
                const inner = r >= 10 && r <= 13 && c >= 10 && c <= 13;
                cellCls = inner ? 'bg-emerald-100' : 'bg-emerald-600';
              } else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
                cellCls = r === 7 && c === 7 ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-amber-300';
                if (r === 7 && c === 7) marker = '👑';
              } else if (r === 7 && c >= 1 && c <= 5) {
                cellCls = 'bg-rose-500/85 text-white';
              } else if (r === 7 && c >= 9 && c <= 13) {
                cellCls = 'bg-emerald-500/85 text-white';
              } else if (c === 7 && r >= 1 && r <= 5) {
                cellCls = 'bg-amber-400/80';
              } else if (c === 7 && r >= 9 && r <= 13) {
                cellCls = 'bg-sky-500/80';
              } else {
                const tIdx = COORD_TO_TRACK.get(key);
                if (tIdx === RED_START_IDX) {
                  cellCls = 'bg-rose-500 text-white';
                  marker = '★';
                } else if (tIdx === GREEN_START_IDX) {
                  cellCls = 'bg-emerald-500 text-white';
                  marker = '★';
                } else if (tIdx !== undefined && SAFE_TRACK_INDICES.has(tIdx)) {
                  cellCls = 'bg-amber-200 text-amber-800';
                  marker = '★';
                }
              }

              // Find tokens currently on this square
              const pHere = ludoPlayerTokens
                .map((pos, idx) => ({ pos, idx, coord: getLudoCoord('player', pos, idx) }))
                .filter((t) => t.coord[0] === r && t.coord[1] === c);
              const cHere = ludoCpuTokens
                .map((pos, idx) => ({ pos, idx, coord: getLudoCoord('cpu', pos, idx) }))
                .filter((t) => t.coord[0] === r && t.coord[1] === c);

              const clickablePlayerToken = pHere.find((t) => legalLudoMoves.has(t.idx));

              return (
                <div
                  key={key}
                  onClick={() => {
                    if (clickablePlayerToken && ludoDice) {
                      audioEngine.playClick();
                      executeLudoMove(
                        'player',
                        clickablePlayerToken.idx,
                        ludoDice,
                        ludoPlayerTokens,
                        ludoCpuTokens,
                      );
                    }
                  }}
                  className={`relative flex items-center justify-center text-[9px] font-bold select-none ${cellCls} ${
                    clickablePlayerToken ? 'cursor-pointer ring-2 ring-yellow-300 z-10' : ''
                  }`}
                >
                  {pHere.length === 0 && cHere.length === 0 && marker}
                  {pHere.length > 0 && (
                    <span
                      className={`w-[84%] h-[84%] rounded-full bg-emerald-600 border-2 border-white text-white text-[8px] font-extrabold flex items-center justify-center shadow ${
                        clickablePlayerToken ? 'animate-pulse ring-2 ring-amber-300' : ''
                      }`}
                    >
                      {pHere.length > 1 ? `×${pHere.length}` : pHere[0].idx + 1}
                    </span>
                  )}
                  {cHere.length > 0 && pHere.length === 0 && (
                    <span className="w-[84%] h-[84%] rounded-full bg-rose-600 border-2 border-white text-white text-[8px] font-extrabold flex items-center justify-center shadow">
                      {cHere.length > 1 ? `×${cHere.length}` : 'R'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Bar */}
        <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-semibold text-center text-white">
          {ludoStatus}
        </div>

        {/* Outcome or Dice + Quick Token Controls */}
        {ludoOutcome ? (
          <div
            className={`p-3.5 rounded-2xl border space-y-2 text-center ${
              ludoOutcome.result === 'win'
                ? 'bg-emerald-950/90 border-emerald-400'
                : 'bg-rose-950/90 border-rose-400'
            }`}
          >
            <div className="text-lg font-extrabold text-white">
              {ludoOutcome.result === 'win' ? '🏆 LUDO CHAMPION!' : '😔 RED CPU WON'}
            </div>
            <div className="text-xs text-slate-200">{ludoOutcome.summary}</div>
            {ludoOutcome.result === 'win' && (
              <div className="text-base font-extrabold font-mono-num text-amber-300">
                +{formatCDF(ludoOutcome.payoutCDF)}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canAfford || startingGame}
                onClick={startLudoMatch}
                className="min-h-[40px] rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold disabled:opacity-45"
              >
                🔄 Play Again
              </button>
              <button
                type="button"
                onClick={() => setScreen('lobby')}
                className="min-h-[40px] rounded-xl bg-slate-800 text-white text-xs font-bold"
              >
                ← Back to Games
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Roll Dice Button + Big Die Display */}
            <div className="flex items-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-400 text-slate-950 font-extrabold text-xl font-mono-num flex items-center justify-center shrink-0 shadow">
                {ludoRolling ? '🎲' : ludoDice ?? '—'}
              </div>
              <button
                type="button"
                disabled={ludoTurn !== 'player' || ludoNeedsMove || ludoRolling}
                onClick={handlePlayerLudoRoll}
                className="flex-1 min-h-[46px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs transition"
              >
                {ludoRolling
                  ? 'Rolling...'
                  : ludoNeedsMove
                    ? 'Tap a glowing Green token below or on board'
                    : ludoTurn === 'player'
                      ? '🎲 Roll Dice'
                      : '⏳ Red CPU Turn...'}
              </button>
            </div>

            {/* Easy Tap Token Controls */}
            <div className={`grid ${ludoPlayerTokens.length === 2 ? 'grid-cols-2' : 'grid-cols-4'} gap-1.5`}>
              {ludoPlayerTokens.map((pos, idx) => {
                const canMove = legalLudoMoves.has(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canMove}
                    onClick={() => {
                      if (canMove && ludoDice) {
                        audioEngine.playClick();
                        executeLudoMove('player', idx, ludoDice, ludoPlayerTokens, ludoCpuTokens);
                      }
                    }}
                    className={`min-h-[40px] rounded-xl text-[10px] font-bold transition ${
                      canMove
                        ? 'bg-emerald-500 text-slate-950 ring-2 ring-amber-300 shadow'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 opacity-65'
                    }`}
                  >
                    <div>🟢 #{idx + 1}</div>
                    <div className="text-[9px]">
                      {pos === -1 ? 'Yard' : pos === 56 ? 'Home 👑' : `${pos}/56`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER MATONGE DICE 7 ====================
  if (screen === 'dice') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-extrabold text-white">🎯 Matonge Dice 7</div>
          <button
            type="button"
            onClick={() => setScreen('lobby')}
            className="min-h-[34px] px-3 rounded-xl bg-slate-800 text-xs font-bold text-slate-200"
          >
            ← Games
          </button>
        </div>

        {renderStakePicker()}

        <div className="p-3 rounded-2xl bg-slate-900 border border-sky-500/35 space-y-2.5">
          <div className="text-xs font-bold text-slate-200">Pick 2-Dice Total Prediction:</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['under', 'Under 7', '2–6 · 1.9x'],
                ['seven', 'Lucky 7', '7 · 4.5x'],
                ['over', 'Over 7', '8–12 · 1.9x'],
              ] as const
            ).map(([k, title, sub]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDicePick(k)}
                className={`min-h-[54px] rounded-xl p-1.5 text-center transition ${
                  dicePick === k
                    ? 'bg-sky-500 text-slate-950 font-extrabold'
                    : 'bg-slate-950 text-slate-200 border border-slate-800'
                }`}
              >
                <div className="text-xs font-extrabold">{title}</div>
                <div className="text-[9px] opacity-85 font-mono-num">{sub}</div>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={diceBusy || !canAfford}
            onClick={rollMatongeDice}
            className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs"
          >
            {diceBusy ? 'Rolling Dice...' : `🎲 Roll & Bet ${formatCDF(parsedStake)}`}
          </button>
        </div>

        {diceResult && (
          <div
            className={`p-3.5 rounded-2xl border text-center space-y-1.5 ${
              diceResult.won
                ? 'bg-emerald-950/85 border-emerald-400'
                : 'bg-rose-950/85 border-rose-400'
            }`}
          >
            <div className="flex items-center justify-center gap-3 text-2xl font-extrabold font-mono-num text-white">
              <span className="w-11 h-11 rounded-xl bg-amber-50 text-slate-950 flex items-center justify-center">
                {diceResult.die1}
              </span>
              <span>+</span>
              <span className="w-11 h-11 rounded-xl bg-amber-50 text-slate-950 flex items-center justify-center">
                {diceResult.die2}
              </span>
              <span>= {diceResult.total}</span>
            </div>
            <div className="text-xs font-extrabold text-white">
              {diceResult.won
                ? `🏆 Winner! +${formatCDF(diceResult.payoutCDF)}`
                : '😔 House took this roll. Try again!'}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER STADIUM PENALTY ====================
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-extrabold text-white">🥅 Stadium Penalty</div>
        <button
          type="button"
          onClick={() => setScreen('lobby')}
          className="min-h-[34px] px-3 rounded-xl bg-slate-800 text-xs font-bold text-slate-200"
        >
          ← Games
        </button>
      </div>

      {renderStakePicker()}

      <div className="p-3 rounded-2xl bg-slate-900 border border-violet-500/35 space-y-2.5">
        <div className="text-xs text-slate-300">
          Score <strong className="text-emerald-300">2/3</strong> goals for{' '}
          <strong className="text-amber-300">1.85x</strong> or{' '}
          <strong className="text-emerald-300">3/3</strong> for{' '}
          <strong className="text-amber-300">2.6x</strong> virtual CDF!
        </div>

        {[0, 1, 2].map((kickIdx) => (
          <div key={kickIdx} className="space-y-1">
            <div className="text-[10px] font-bold text-slate-400">Kick #{kickIdx + 1} Aim:</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['left', 'center', 'right'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() =>
                    setPenaltyPicks((prev) => prev.map((v, i) => (i === kickIdx ? dir : v)))
                  }
                  className={`min-h-[36px] rounded-xl text-[11px] font-bold capitalize transition ${
                    penaltyPicks[kickIdx] === dir
                      ? 'bg-violet-500 text-white'
                      : 'bg-slate-950 text-slate-300 border border-slate-800'
                  }`}
                >
                  {dir === 'left' ? '↖ Left' : dir === 'center' ? '⬆ Center' : '↗ Right'}
                </button>
              ))}
            </div>
          </div>
        ))}

        <button
          type="button"
          disabled={penaltyBusy || !canAfford}
          onClick={shootPenalties}
          className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs"
        >
          {penaltyBusy ? 'Shooting...' : `⚽ Shoot 3 Penalties · Bet ${formatCDF(parsedStake)}`}
        </button>
      </div>

      {penaltyResult && (
        <div
          className={`p-3.5 rounded-2xl border space-y-2 ${
            penaltyResult.won
              ? 'bg-emerald-950/85 border-emerald-400'
              : 'bg-rose-950/85 border-rose-400'
          }`}
        >
          <div className="text-center text-sm font-extrabold text-white">
            {penaltyResult.won
              ? `🏆 ${penaltyResult.goals}/3 Goals! +${formatCDF(penaltyResult.payoutCDF)}`
              : `🧤 Keeper stopped you (${penaltyResult.goals}/3 goals)`}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
            {penaltyResult.kicks.map((k, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-xl border ${
                  k.scored
                    ? 'bg-emerald-900/60 border-emerald-400/50 text-emerald-200'
                    : 'bg-rose-900/60 border-rose-400/50 text-rose-200'
                }`}
              >
                <div className="font-bold">{k.scored ? '⚽ GOAL!' : '🧤 SAVED'}</div>
                <div className="text-[9px] capitalize">
                  You: {k.shot} · GK: {k.keeper}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
