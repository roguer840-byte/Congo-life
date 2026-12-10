import { useEffect, useState } from 'react';
import {
  CITIES,
  SHOP_ITEMS,
  VEHICLES,
  formatCDF,
} from '../../shared/gameData';
import type {
  PlayerProfile,
  PublicPlayerSummary,
} from '../../shared/types';
import { RESTAURANT_MENU } from './phoneCatalog';

export function MobileMoneyApp({
  player,
  remotePlayers,
  t,
  apiCall,
  onToast,
}: {
  player: PlayerProfile;
  remotePlayers: PublicPlayerSummary[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'wallet' | 'send' | 'bills' | 'history'>('wallet');
  const [bankAmount, setBankAmount] = useState('25000');
  const [targetId, setTargetId] = useState('');
  const [sendAmount, setSendAmount] = useState('5000');

  const others = remotePlayers.filter((r) => r.id !== player.id);
  const txs = player.walletTransactions || [];
  const totalBills = player.housing.electricityBillDue + player.housing.waterBillDue;

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 text-white shadow-lg">
        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80">
          Congo Mobile Money • Virtual CDF
        </div>
        <div className="text-2xl font-extrabold font-mono-num mt-1">
          {formatCDF(player.balanceCDF)}
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-emerald-100/90">
          <span>Bank Savings: {formatCDF(player.bankSavingsCDF)}</span>
          <span>Due Bills: {formatCDF(totalBills)}</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
        {(
          [
            ['wallet', 'Save'],
            ['send', 'Send CDF'],
            ['bills', 'Bills'],
            ['history', 'History'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[38px] rounded-lg text-[11px] font-bold ${
              tab === id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'wallet' && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="text-xs font-bold text-white">Rawbank Cash ↔ Savings</div>
          <input
            type="number"
            min={500}
            step={500}
            value={bankAmount}
            onChange={(e) => setBankAmount(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono-num text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await apiCall('/api/bank/transfer', {
                  direction: 'deposit',
                  amount: Number(bankAmount),
                });
                if (res?.ok) onToast('🏦 Deposited to savings!');
              }}
              className="min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
            >
              {t('inv.deposit')}
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await apiCall('/api/bank/transfer', {
                  direction: 'withdraw',
                  amount: Number(bankAmount),
                });
                if (res?.ok) onToast('💵 Withdrew to wallet!');
              }}
              className="min-h-[42px] rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
            >
              {t('inv.withdraw')}
            </button>
          </div>
        </div>
      )}

      {tab === 'send' && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="text-xs font-bold text-white">Send Any CDF Amount to Citizen</div>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="">Choose recipient...</option>
            {others.map((rp) => (
              <option key={rp.id} value={rp.id}>
                {rp.online ? '🟢' : '⚪'} {rp.characterName} (@{rp.username})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            step={1}
            value={sendAmount}
            onChange={(e) => setSendAmount(e.target.value)}
            placeholder="Any CDF amount"
            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono-num text-white"
          />
          <button
            type="button"
            disabled={!targetId}
            onClick={async () => {
              const amt = Math.floor(Number(sendAmount));
              if (!targetId || !Number.isFinite(amt) || amt <= 0) {
                onToast('Select recipient & enter a valid CDF amount');
                return;
              }
              const res = await apiCall('/api/players/gift', { targetId, amount: amt });
              if (res?.ok) {
                onToast(`💸 Sent ${formatCDF(amt)}!`);
              }
            }}
            className="w-full min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold disabled:opacity-50"
          >
            Send Mobile Money
          </button>
        </div>
      )}

      {tab === 'bills' && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">⚡ SNEL Electricity</span>
            <span className="font-mono-num font-bold text-amber-300">
              {formatCDF(player.housing.electricityBillDue)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">💧 REGIDESO Water</span>
            <span className="font-mono-num font-bold text-sky-300">
              {formatCDF(player.housing.waterBillDue)}
            </span>
          </div>
          <button
            type="button"
            disabled={totalBills <= 0}
            onClick={async () => {
              const res = await apiCall('/api/housing/pay-bills', {});
              if (res?.ok) onToast('⚡ Utility bills paid!');
            }}
            className="w-full min-h-[44px] rounded-xl bg-sky-500 text-slate-950 text-xs font-bold disabled:opacity-40"
          >
            {totalBills > 0 ? `Pay Total (${formatCDF(totalBills)})` : 'All Bills Cleared ✓'}
          </button>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-1.5">
          {txs.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              Transactions appear here as you earn, shop, pay bills, or transfer CDF.
            </div>
          ) : (
            txs.slice(0, 25).map((tx) => {
              const isCredit = tx.direction === 'in';
              return (
                <div
                  key={tx.id}
                  className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{tx.label}</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div
                    className={`text-xs font-extrabold font-mono-num shrink-0 ${
                      tx.kind === 'bank' ? 'text-sky-300' : isCredit ? 'text-emerald-400' : 'text-rose-300'
                    }`}
                  >
                    {tx.kind === 'bank' ? '⇄ ' : isCredit ? '+' : '-'}
                    {formatCDF(tx.amountCDF)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function FoodDeliveryApp({
  player,
  priceMultiplier,
  apiCall,
  onToast,
}: {
  player: PlayerProfile;
  priceMultiplier: number;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToast: (msg: string) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const orders = player.foodOrders || [];

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-600/30 to-slate-900 border border-orange-500/30">
        <div className="text-xs font-extrabold text-orange-200">🛵 Congo Food Delivery</div>
        <div className="text-[11px] text-slate-300 mt-0.5">
          Fresh Congolese dishes delivered to your active home. Wallet: {formatCDF(player.balanceCDF)}
        </div>
      </div>

      {orders.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-300">Active & Recent Orders</div>
          {orders.slice(0, 4).map((o) => {
            const secLeft = Math.max(0, Math.ceil((o.etaAt - now) / 1000));
            const mealLabel =
              RESTAURANT_MENU.find((m) => m.id === o.itemId)?.itemName || o.itemTitleKey;
            return (
              <div
                key={o.id}
                className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {o.emoji} {mealLabel}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {o.restaurantName} • +{o.hungerGain}% Hunger
                  </div>
                </div>
                {o.status === 'claimed' ? (
                  <span className="text-[10px] font-bold text-emerald-400">Delivered ✓</span>
                ) : secLeft > 0 ? (
                  <span className="text-[11px] font-bold font-mono-num text-amber-300">
                    🛵 {secLeft}s
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiCall('/api/phone/food-delivery/claim', { orderId: o.id });
                      if (res?.ok) onToast('🍽️ Meal delivered & eaten!');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-bold shrink-0"
                  >
                    Receive & Eat
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">Kinshasa Restaurants</div>
        {RESTAURANT_MENU.map((m) => {
          const price = Math.round(m.priceCDF * priceMultiplier);
          return (
            <div key={m.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-orange-300">
                    {m.restaurantName} • {m.district}
                  </div>
                  <div className="text-xs font-extrabold text-white">
                    {m.emoji} {m.itemName}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">{m.description}</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-emerald-300">
                  +{m.hungerGain}% Food • +{m.energyGain}% ⚡ • {m.etaSec}s
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiCall('/api/phone/food-delivery', {
                      menuId: m.id,
                      quantity: 1,
                    });
                    if (res?.ok) onToast(`🛵 ${m.restaurantName} preparing your order!`);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-orange-500 text-slate-950 text-[11px] font-bold font-mono-num"
                >
                  Order {formatCDF(price)}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FashionStoreApp({
  player,
  priceMultiplier,
  t,
  apiCall,
  onOpenCustomize,
  onToast,
}: {
  player: PlayerProfile;
  priceMultiplier: number;
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onOpenCustomize: () => void;
  onToast: (msg: string) => void;
}) {
  const fashionItems = SHOP_ITEMS.filter((s) => s.category === 'fashion');
  const [nameInput, setNameInput] = useState(player.character.name);
  const ownedIds = new Set(player.inventory.filter((i) => i.quantity > 0).map((i) => i.itemId));

  const isEquipped = (item: (typeof SHOP_ITEMS)[number]) =>
    (item.outfitKey && player.character.outfit === item.outfitKey) ||
    (item.shoeKey && player.character.shoes === item.shoeKey) ||
    (item.accessoryKey && player.character.accessory === item.accessoryKey);

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-pink-950/60 to-slate-900 border border-pink-500/30 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-extrabold text-pink-200">👗 Sapeur Fashion Boutique</div>
            <div className="text-[11px] text-slate-300">
              Outfit: {player.character.outfit.replace('_', ' ')} • Shoes:{' '}
              {player.character.shoes.replace('_', ' ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCustomize}
            className="min-h-[36px] px-3 rounded-xl bg-pink-500 text-white text-[11px] font-bold"
          >
            3D Studio
          </button>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={nameInput}
            maxLength={24}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Character name"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <button
            type="button"
            onClick={async () => {
              const res = await apiCall('/api/player/character', { name: nameInput });
              if (res?.ok) onToast('✨ Name updated!');
            }}
            className="min-h-[36px] px-3 rounded-xl bg-slate-800 text-xs font-bold text-white"
          >
            Save
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {(['short_fade', 'braids', 'afro', 'locs', 'waves', 'bun'] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={async () => {
                const res = await apiCall('/api/player/character', { hairStyle: h });
                if (res?.ok) onToast(`💇 Hairstyle updated to ${h.replace('_', ' ')}`);
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                player.character.hairStyle === h
                  ? 'bg-pink-500 text-white'
                  : 'bg-slate-950 text-slate-300'
              }`}
            >
              {h.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {fashionItems.map((item) => {
          const owned = ownedIds.has(item.id) || isEquipped(item);
          const equipped = isEquipped(item);
          const price = Math.round(item.priceCDF * priceMultiplier);
          return (
            <div
              key={item.id}
              className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-bold text-white">
                  {item.emoji} {t(item.titleKey)}
                </div>
                <div className="text-[11px] font-mono-num text-amber-300">
                  {owned ? 'Owned ✓' : formatCDF(price)}
                </div>
              </div>
              {equipped ? (
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                  Equipped
                </span>
              ) : owned ? (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiCall('/api/player/character', {
                      outfit: item.outfitKey,
                      shoes: item.shoeKey,
                      accessory: item.accessoryKey,
                    });
                    if (res?.ok) onToast(`👕 Equipped ${t(item.titleKey)}!`);
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-sky-500 text-slate-950 text-[11px] font-bold"
                >
                  Wear Now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiCall('/api/shop/buy', { itemId: item.id });
                    if (res?.ok) {
                      await apiCall('/api/player/character', {
                        outfit: item.outfitKey,
                        shoes: item.shoeKey,
                        accessory: item.accessoryKey,
                      });
                      onToast(`🛍️ Bought & equipped ${t(item.titleKey)}!`);
                    }
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-pink-500 text-white text-[11px] font-bold"
                >
                  Buy & Wear
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={async () => {
          const res = await apiCall('/api/player/character', {
            outfit: 'basic_tee',
            shoes: 'basic_sandals',
            accessory: 'none',
          });
          if (res?.ok) onToast('👕 Switched to starter outfit');
        }}
        className="w-full min-h-[40px] rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300"
      >
        Reset to Starter Look
      </button>
    </div>
  );
}

export function CarGarageControls({
  player,
  priceMultiplier,
  t,
  apiCall,
  onToggleDrive,
  onLaunchBoat,
  onLaunchPrivateJet,
  onToast,
}: {
  player: PlayerProfile;
  priceMultiplier: number;
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToggleDrive: (force?: boolean) => void;
  onLaunchBoat?: (vehicleId?: string) => void;
  onLaunchPrivateJet?: () => void;
  onToast: (msg: string) => void;
}) {
  const [sub, setSub] = useState<'garage' | 'showroom'>('garage');
  const [showroomColors, setShowroomColors] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nickDraft, setNickDraft] = useState('');
  const [colorDraft, setColorDraft] = useState('#ef4444');

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
        {(['garage', 'showroom'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSub(s)}
            className={`min-h-[38px] rounded-lg text-xs font-bold ${
              sub === s ? 'bg-rose-600 text-white' : 'text-slate-300'
            }`}
          >
            {s === 'garage' ? `${t('vehicles.my_garage')} (${player.vehicles.length})` : t('vehicles.dealership')}
          </button>
        ))}
      </div>

      {sub === 'garage' ? (
        player.vehicles.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
            <div className="text-xs text-slate-300">{t('vehicles.empty_garage')}</div>
            <button
              type="button"
              onClick={() => setSub('showroom')}
              className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-bold"
            >
              Visit Dealership
            </button>
          </div>
        ) : (
          player.vehicles.map((v) => {
            const def = VEHICLES.find((d) => d.id === v.modelId);
            const active = player.activeVehicleId === v.id;
            const isBoat = def?.category === 'boat';
            const isPlane = def?.category === 'jet';
            const resaleCDF = Math.max(
              10_000,
              Math.round((def?.priceCDF || 50_000) * 0.65 * (0.5 + 0.5 * (v.condition / 100))),
            );
            return (
              <div key={v.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: v.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {def?.emoji} {v.customName}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ⛽ {Math.round(v.fuel)}% • 🔧 {Math.round(v.condition)}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (isPlane && onLaunchPrivateJet) {
                        onLaunchPrivateJet();
                        return;
                      }
                      if (isBoat && onLaunchBoat) {
                        onLaunchBoat(v.id);
                        return;
                      }
                      if (active) {
                        await apiCall('/api/vehicles/active', { vehicleId: null });
                        onToggleDrive(false);
                      } else {
                        const res = await apiCall('/api/vehicles/active', { vehicleId: v.id });
                        if (res?.ok) onToggleDrive(true);
                      }
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold shrink-0 ${
                      active ? 'bg-slate-800 text-slate-200' : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {isPlane ? '✈️ Fly' : isBoat ? '🚤 Sail' : active ? 'Park' : 'Drive'}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => apiCall('/api/vehicles/service', { vehicleId: v.id, service: 'refuel' })}
                    className="min-h-[36px] rounded-xl bg-amber-500/20 text-amber-300 text-[10px] font-bold"
                  >
                    ⛽ Refuel
                  </button>
                  <button
                    type="button"
                    onClick={() => apiCall('/api/vehicles/service', { vehicleId: v.id, service: 'repair' })}
                    className="min-h-[36px] rounded-xl bg-sky-500/20 text-sky-300 text-[10px] font-bold"
                  >
                    🔧 Repair
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingId === v.id) {
                        setEditingId(null);
                      } else {
                        setEditingId(v.id);
                        setNickDraft(v.customName);
                        setColorDraft(v.color);
                      }
                    }}
                    className="min-h-[36px] rounded-xl bg-indigo-500/20 text-indigo-300 text-[10px] font-bold"
                  >
                    🎨 Custom
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiCall('/api/vehicles/sell', { vehicleId: v.id });
                      if (res?.ok) onToast(`💰 Sold for ${formatCDF(res.data?.soldCDF || resaleCDF)}`);
                    }}
                    className="min-h-[36px] rounded-xl bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                  >
                    Sell
                  </button>
                </div>

                {editingId === v.id && (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <input
                      type="text"
                      value={nickDraft}
                      maxLength={28}
                      onChange={(e) => setNickDraft(e.target.value)}
                      placeholder="Vehicle nickname"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <div className="flex items-center gap-1.5">
                      {(def?.colorOptions || ['#ef4444', '#0ea5e9', '#10b981', '#eab308', '#0f172a', '#f8fafc']).map(
                        (col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setColorDraft(col)}
                            className={`w-6 h-6 rounded-full border-2 ${
                              colorDraft === col ? 'border-white scale-110' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ),
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await apiCall('/api/vehicles/customize', {
                          vehicleId: v.id,
                          customName: nickDraft,
                          color: colorDraft,
                        });
                        if (res?.ok) {
                          setEditingId(null);
                          onToast('🎨 Vehicle customized!');
                        }
                      }}
                      className="w-full min-h-[36px] rounded-lg bg-indigo-500 text-white text-[11px] font-bold"
                    >
                      Apply ({colorDraft !== v.color ? '2,000 CDF Paint' : 'Free Rename'})
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )
      ) : (
        <div className="space-y-2">
          {VEHICLES.map((def) => {
            const price = Math.round(def.priceCDF * priceMultiplier);
            const selectedColor = showroomColors[def.id] || def.colorOptions[0];
            return (
              <div key={def.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {def.emoji} {t(def.titleKey)}
                    </div>
                    <div className="text-[11px] font-mono-num text-amber-300">{formatCDF(price)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiCall('/api/vehicles/buy', {
                        modelId: def.id,
                        color: selectedColor,
                      });
                      if (res?.ok) {
                        setSub('garage');
                        onToast(`🚗 Purchased ${t(def.titleKey)}!`);
                      }
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                  >
                    Buy
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {def.colorOptions.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setShowroomColors((prev) => ({ ...prev, [def.id]: c }))}
                      className={`w-5 h-5 rounded-full border-2 ${
                        selectedColor === c ? 'border-white' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
