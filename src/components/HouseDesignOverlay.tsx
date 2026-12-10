import { useState } from 'react';
import {
  BUILDING_MATERIALS,
  BUILD_ACTION_COSTS,
  FURNITURE_STYLE_META,
  SHOP_ITEMS,
  formatCDF,
} from '../shared/gameData';
import type {
  BuildingMaterialId,
  CustomHouseDesign,
  DesignCameraView,
  DesignToolId,
  FloorMaterialId,
  GardenElementType,
  PlayerProfile,
  RoofStyleId,
  WallMaterialId,
  WorldEnvironmentState,
} from '../shared/types';

type DesignDrawerTab =
  | 'build'
  | 'walls'
  | 'floors'
  | 'roofs'
  | 'doors'
  | 'windows'
  | 'furniture'
  | 'materials'
  | 'colors'
  | 'garden';

interface HouseDesignOverlayProps {
  player: PlayerProfile;
  world: WorldEnvironmentState;
  propertyId: string;
  design: CustomHouseDesign;
  cameraView: DesignCameraView;
  activeTool: DesignToolId;
  selectedId: string | null;
  selectedCatalogItemId: string;
  previewColor: string;
  previewStyle: string;
  previewRotation: number;
  canUndo: boolean;
  canRedo: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onChangeCameraView: (view: DesignCameraView) => void;
  onZoom: (delta: number) => void;
  onSelectTool: (tool: DesignToolId) => void;
  onSelectCatalogItem: (itemId: string) => void;
  onChangePreviewColor: (color: string) => void;
  onChangePreviewStyle: (style: string) => void;
  onRotateAction: () => void;
  onDeleteSelected: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDesign: () => void;
  onLoadDesign: () => void;
  onExitDesignMode: () => void;
  onBuyMaterial: (materialId: BuildingMaterialId) => void;
  onApplyArchitecture: (
    actionType: string,
    payload: Record<string, unknown>,
  ) => void;
  onResizeSelectedRoom: (dw: number, dd: number) => void;
}

const SWATCHES = [
  '#faf5ef',
  '#e2e8f0',
  '#fef3c7',
  '#fde68a',
  '#d97706',
  '#9a3412',
  '#78350f',
  '#065f46',
  '#0284c7',
  '#1d4ed8',
  '#be123c',
  '#334155',
  '#0f172a',
];

export default function HouseDesignOverlay({
  player,
  world,
  design,
  cameraView,
  activeTool,
  selectedId,
  selectedCatalogItemId,
  previewColor,
  previewStyle,
  canUndo,
  canRedo,
  t,
  onChangeCameraView,
  onZoom,
  onSelectTool,
  onSelectCatalogItem,
  onChangePreviewColor,
  onChangePreviewStyle,
  onRotateAction,
  onDeleteSelected,
  onUndo,
  onRedo,
  onSaveDesign,
  onLoadDesign,
  onExitDesignMode,
  onBuyMaterial,
  onApplyArchitecture,
  onResizeSelectedRoom,
}: HouseDesignOverlayProps) {
  const [drawerTab, setDrawerTab] = useState<DesignDrawerTab>('furniture');
  const [drawerOpen, setDrawerOpen] = useState(true);

  const mult = world.priceMultiplier || 1;
  const inv = player.housing.materialsInventory || {};
  const furnItems = SHOP_ITEMS.filter((i) => i.category === 'furniture');
  const selectedFurnMeta = FURNITURE_STYLE_META[selectedCatalogItemId];

  const selectedRoom = design.rooms.find((r) => r.id === selectedId);
  const selectedPlacedFurn = design.furniture.find((f) => f.id === selectedId);

  const tabBtn = (id: DesignDrawerTab, label: string, targetTool?: DesignToolId) => (
    <button
      key={id}
      type="button"
      onClick={() => {
        setDrawerTab(id);
        setDrawerOpen(true);
        if (targetTool) onSelectTool(targetTool);
      }}
      className={`min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
        drawerTab === id
          ? 'bg-amber-500 text-slate-950 border-amber-400'
          : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-3">
      {/* Top Design Mode Header & Camera Bar */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-950 border border-amber-500/60 shadow-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-extrabold text-sm text-amber-300">
              🏗️ {t('design.title')}
            </span>
            <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300">
              💵 {formatCDF(player.balanceCDF)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-bold text-white"
            >
              ↩️ {t('design.undo')}
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-bold text-white"
            >
              ↪️ {t('design.redo')}
            </button>
            <button
              type="button"
              onClick={onSaveDesign}
              className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
            >
              💾 {t('design.save')}
            </button>
            <button
              type="button"
              onClick={onLoadDesign}
              className="min-h-[44px] px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
            >
              📂 {t('design.load')}
            </button>
            <button
              type="button"
              onClick={onExitDesignMode}
              className="min-h-[44px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white"
            >
              ✕ {t('design.exit')}
            </button>
          </div>
        </div>

        {/* Camera & Transform Quick Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-950 border border-slate-800 shadow-xl">
            {(
              [
                ['isometric', '📐 Isometric'],
                ['top_down', '🗺️ Top-Down'],
                ['interior', '🛋️ Interior'],
                ['exterior', '🏡 Exterior'],
              ] as const
            ).map(([view, label]) => (
              <button
                key={view}
                type="button"
                onClick={() => onChangeCameraView(view)}
                className={`min-h-[44px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                  cameraView === view
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onZoom(-2.0)}
              aria-label="Zoom In"
              className="min-w-[44px] min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-extrabold text-white"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => onZoom(2.0)}
              aria-label="Zoom Out"
              className="min-w-[44px] min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-extrabold text-white"
            >
              −
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-950 border border-slate-800 shadow-xl">
            <button
              type="button"
              onClick={() => onSelectTool('move')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                activeTool === 'move'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              ✋ {t('design.move')}
            </button>
            <button
              type="button"
              onClick={onRotateAction}
              className="min-h-[44px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200"
            >
              🔄 {t('design.rotate')}
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                activeTool === 'delete'
                  ? 'bg-red-500 text-white'
                  : 'bg-slate-900 text-red-300 hover:bg-slate-800'
              }`}
            >
              🗑️ {t('design.delete')}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Mobile-Friendly Design Controls & Catalog Drawer */}
      <div className="pointer-events-auto flex flex-col gap-1.5 max-w-5xl w-full mx-auto">
        {drawerOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl max-h-[38vh] overflow-y-auto space-y-2.5">
            {drawerTab === 'build' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    🏗️ Tap floor in 3D view to place new Room / Extension ({design.rooms.length} rooms)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectTool('room')}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                        activeTool === 'room' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-white border border-slate-700'
                      }`}
                    >
                      ➕ Add Room ({formatCDF(BUILD_ACTION_COSTS.room.cdf * mult)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTool('stairs')}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                        activeTool === 'stairs' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-white border border-slate-700'
                      }`}
                    >
                      🪜 Add Stairs ({formatCDF(BUILD_ACTION_COSTS.stairs.cdf * mult)})
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['porch', 'balcony', 'patio', 'garage', 'upper_floor'] as const).map((ext) => (
                    <button
                      key={ext}
                      type="button"
                      onClick={() => {
                        onChangePreviewStyle(ext);
                        onSelectTool('extension');
                      }}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border ${
                        activeTool === 'extension' && previewStyle === ext
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700'
                      }`}
                    >
                      + {ext.replace('_', ' ')} ({formatCDF(BUILD_ACTION_COSTS.extension.cdf * mult)})
                    </button>
                  ))}
                </div>
                {selectedRoom && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800 text-xs">
                    <span className="font-bold text-emerald-300">
                      📐 {selectedRoom.name}: {selectedRoom.width.toFixed(1)}m × {selectedRoom.depth.toFixed(1)}m
                    </span>
                    <button
                      type="button"
                      onClick={() => onResizeSelectedRoom(1, 0)}
                      className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 text-white font-semibold"
                    >
                      +Width ({formatCDF(BUILD_ACTION_COSTS.resize_room.cdf * mult)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onResizeSelectedRoom(0, 1)}
                      className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 text-white font-semibold"
                    >
                      +Depth
                    </button>
                    <button
                      type="button"
                      onClick={() => onResizeSelectedRoom(-1, -1)}
                      className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 text-white font-semibold"
                    >
                      −Shrink
                    </button>
                  </div>
                )}
              </div>
            )}

            {drawerTab === 'walls' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    🧱 Tap 3D floor to build wall ({formatCDF(BUILD_ACTION_COSTS.wall.cdf * mult)} or 1 Concrete pack · Owned: {inv.concrete || 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTool('wall')}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                      activeTool === 'wall' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-white border border-slate-700'
                    }`}
                  >
                    🧱 Place Wall Mode
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['concrete', 'bricks', 'stucco', 'wood_panel', 'marble'] as WallMaterialId[]).map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => onApplyArchitecture('paint', { wallMaterial: mat, wallColor: previewColor })}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border ${
                        design.exteriorWallMaterial === mat
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700'
                      }`}
                    >
                      {mat.replace('_', ' ')} ({formatCDF(BUILD_ACTION_COSTS.paint.cdf * mult)})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === 'floors' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-300">
                  ⬜ Choose Floor Material ({formatCDF(BUILD_ACTION_COSTS.floor.cdf * mult)} or 1 Tile/Wood pack · Tiles: {inv.tiles || 0} · Wood: {inv.wooden_floors || 0})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['tiles', 'Ceramic Tiles'],
                      ['wooden_floors', 'Hardwood Planks'],
                      ['marble_tiles', 'Luxury Marble'],
                      ['terracotta_tiles', 'Terracotta Tile'],
                      ['polished_concrete', 'Polished Concrete'],
                    ] as [FloorMaterialId, string][]
                  ).map(([mat, label]) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => onApplyArchitecture('floor', { floorMaterial: mat, floorColor: previewColor })}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border ${
                        design.floorMaterial === mat
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === 'roofs' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-300">
                  🏠 Choose Roof Style ({formatCDF(BUILD_ACTION_COSTS.roof.cdf * mult)} or 1 Roofing pack · Owned: {inv.roofing_materials || 0})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['modern_flat', 'Modern Flat Slab'],
                      ['hip_tile', 'Classic Hip Tile'],
                      ['gable_metal', 'Ribbed Metal'],
                      ['villa_terrace', 'Villa Rooftop Terrace'],
                    ] as [RoofStyleId, string][]
                  ).map(([rs, label]) => (
                    <button
                      key={rs}
                      type="button"
                      onClick={() => {
                        onChangeCameraView('exterior');
                        onApplyArchitecture('roof', { roofStyle: rs, roofColor: previewColor });
                      }}
                      className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border ${
                        design.roofStyle === rs
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(drawerTab === 'doors' || drawerTab === 'windows') && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300">
                  {drawerTab === 'doors'
                    ? `🚪 Tap 3D scene to place Hinged Door (${formatCDF(BUILD_ACTION_COSTS.door.cdf * mult)} or 1 Door · Owned: ${inv.doors || 0})`
                    : `🪟 Tap 3D scene to place Glass Window (${formatCDF(BUILD_ACTION_COSTS.window.cdf * mult)} or 1 Window · Owned: ${inv.glass_windows || 0})`}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectTool('door')}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                      activeTool === 'door' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-white border border-slate-700'
                    }`}
                  >
                    🚪 Place Door
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTool('window')}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold ${
                      activeTool === 'window' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-white border border-slate-700'
                    }`}
                  >
                    🪟 Place Window
                  </button>
                </div>
              </div>
            )}

            {drawerTab === 'furniture' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    🛋️ Select furniture & tap 3D floor to preview/place (auto-uses owned or deducts CDF)
                  </span>
                  {selectedFurnMeta && (
                    <div className="flex items-center gap-1.5">
                      {selectedFurnMeta.styles.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onChangePreviewStyle(st)}
                          className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold border ${
                            previewStyle === st
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-slate-900 text-slate-300 border-slate-700'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {furnItems.map((item) => {
                    const price = Math.round(item.priceCDF * mult);
                    const owned =
                      player.housing.ownedFurnitureCounts?.[item.id] ??
                      (player.housing.furnitureIds.includes(item.id) ? 1 : 0);
                    const placed = design.furniture.filter((f) => f.itemId === item.id).length;
                    const available = Math.max(0, owned - placed);
                    const active = selectedCatalogItemId === item.id && activeTool === 'furniture';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectCatalogItem(item.id);
                          onSelectTool('furniture');
                        }}
                        className={`min-h-[58px] min-w-[116px] px-2.5 py-1.5 rounded-xl border text-left shrink-0 transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-white border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">
                          {item.emoji} {t(item.titleKey)}
                        </div>
                        <div
                          className={`text-[10px] font-mono-num mt-0.5 ${
                            active ? 'text-slate-900 font-bold' : available > 0 ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {available > 0 ? `Owned (${available} free)` : formatCDF(price)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {drawerTab === 'materials' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {BUILDING_MATERIALS.map((mat) => {
                  const price = Math.round(mat.priceCDF * mult);
                  const qty = inv[mat.id] || 0;
                  return (
                    <div
                      key={mat.id}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {mat.emoji} {t(mat.titleKey)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Pack +{mat.unitPack} · Stock: <span className="text-emerald-300 font-bold">{qty}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyMaterial(mat.id)}
                        className="min-h-[44px] px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold font-mono-num shrink-0"
                      >
                        {formatCDF(price)}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {drawerTab === 'colors' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-300">
                    🎨 Choose Color Swatch (Paint Wall / Roof / Selected Furniture)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyArchitecture('paint', { wallColor: previewColor })}
                      className="min-h-[44px] px-3 rounded-lg bg-emerald-600 text-white font-bold"
                    >
                      Paint Exterior ({formatCDF(BUILD_ACTION_COSTS.paint.cdf * mult)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyArchitecture('roof', { roofColor: previewColor })}
                      className="min-h-[44px] px-3 rounded-lg bg-sky-600 text-white font-bold"
                    >
                      Color Roof
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Color ${hex}`}
                      onClick={() => onChangePreviewColor(hex)}
                      className={`w-10 h-10 rounded-xl border-2 ${
                        previewColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  {selectedPlacedFurn && (
                    <span className="text-[11px] text-emerald-300 self-center ml-2">
                      ✓ Selected item updated live!
                    </span>
                  )}
                </div>
              </div>
            )}

            {drawerTab === 'garden' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-300">
                  🌴 Select Garden / Fence / Gate item & tap compound yard in 3D view
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {(
                    [
                      ['fence', '🧱 Fence'],
                      ['gate', '⛩️ Gate'],
                      ['palm_tree', '🌴 Palm Tree'],
                      ['flower_bed', '🌺 Flower Bed'],
                      ['pathway', '🪨 Pathway'],
                      ['fountain', '⛲ Fountain'],
                      ['outdoor_lamp', '🏮 Yard Lamp'],
                      ['lawn_patch', '🌿 Lawn'],
                    ] as [GardenElementType, string][]
                  ).map(([gType, label]) => {
                    const price = Math.round(BUILD_ACTION_COSTS.garden[gType].cdf * mult);
                    const active = activeTool === 'garden' && previewStyle === gType;
                    return (
                      <button
                        key={gType}
                        type="button"
                        onClick={() => {
                          onChangePreviewStyle(gType);
                          onSelectTool('garden');
                        }}
                        className={`min-h-[54px] min-w-[110px] px-2.5 py-1.5 rounded-xl border text-left shrink-0 ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-white border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold">{label}</div>
                        <div className={`text-[10px] font-mono-num ${active ? 'text-slate-900 font-bold' : 'text-amber-300'}`}>
                          {formatCDF(price)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Scrollable Tool Ribbon */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="min-h-[44px] px-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold shrink-0"
          >
            {drawerOpen ? '▾' : '▴'}
          </button>
          {tabBtn('build', `🏗️ ${t('design.build')}`, 'room')}
          {tabBtn('walls', `🧱 ${t('design.walls')}`, 'wall')}
          {tabBtn('floors', `⬜ ${t('design.floors')}`, 'floor')}
          {tabBtn('roofs', `🏠 ${t('design.roofs')}`, 'roof')}
          {tabBtn('doors', `🚪 ${t('design.doors')}`, 'door')}
          {tabBtn('windows', `🪟 ${t('design.windows')}`, 'window')}
          {tabBtn('furniture', `🛋️ ${t('design.furniture')}`, 'furniture')}
          {tabBtn('materials', `📦 ${t('design.materials')}`)}
          {tabBtn('colors', `🎨 ${t('design.colors')}`, 'paint')}
          {tabBtn('garden', `🌴 ${t('design.garden')}`, 'garden')}
        </div>
      </div>
    </div>
  );
}
