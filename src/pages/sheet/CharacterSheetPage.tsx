import { useMemo, useState, type CSSProperties } from 'react';
import { Dices, Trash2, X } from 'lucide-react';
import { computeCharacterStats } from '../../engine/index.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useUiScaleStore } from '../../store/useUiScaleStore.js';
import { rollDie, type AdvState } from '../../components/shared/sheetUtils.js';
import { SheetHeader } from '../../components/sheet/SheetHeader.js';
import { SheetPageCore } from './SheetPageCore.js';
import { SheetPageGear } from './SheetPageGear.js';
import { SheetPagePowers } from './SheetPagePowers.js';
import { SheetPageBio } from './SheetPageBio.js';

export function CharacterSheetShell() {
  const [trayOpen, setTrayOpen] = useState(false);

  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const sheetPage = useProfileStore((s) => s.sheetPage);
  const updateActiveCharacter = useProfileStore((s) => s.updateActiveCharacter);
  const revertActiveLevel = useProfileStore((s) => s.revertActiveLevel);
  const openLevelUp = useInspectorStore((s) => s.openLevelUp);
  const inspectorOpen = useInspectorStore((s) => Boolean(s.inspectedEntry));
  const uiScale = useUiScaleStore((s) => s.scale);
  const rollHistory = useProfileStore((s) => s.rollHistory);
  const recordRoll = useProfileStore((s) => s.recordRoll);
  const clearRolls = useProfileStore((s) => s.clearRolls);

  const derived = useMemo(
    () => (activeCharacter ? computeCharacterStats(activeCharacter) : null),
    [activeCharacter]
  );

  if (!activeCharacter || !derived) {
    return null;
  }

  const handleRoll = (
    label: string,
    detail: string,
    total: number,
    advState?: AdvState,
    natFlag?: 'nat20' | 'nat1'
  ) => {
    recordRoll(label, detail, total, advState, natFlag);
    setTrayOpen(true);
  };

  return (
    <div
      className={`relative transition-[padding] duration-200 ${
        inspectorOpen ? 'lg:pr-[24.5rem]' : ''
      }`}
    >
      <div
        className="sheet-scale-root sheet-grid-scope sheet-page-wrap"
        style={{ '--sheet-scale': uiScale / 100 } as CSSProperties}
      >
        <SheetHeader
          character={activeCharacter}
          derived={derived}
          onUpdate={updateActiveCharacter}
          onOpenLevelUp={openLevelUp}
          onRevertLevel={() => void revertActiveLevel()}
        />

        {(sheetPage === 'core' || sheetPage === 'all') && (
          <SheetPageCore
            character={activeCharacter}
            derived={derived}
            onUpdate={updateActiveCharacter}
            onRoll={handleRoll}
          />
        )}

        {(sheetPage === 'gear' || sheetPage === 'all') && (
          <div className={sheetPage === 'all' ? 'print-page-break' : ''}>
            <SheetPageGear
              character={activeCharacter}
              derived={derived}
              onUpdate={updateActiveCharacter}
            />
          </div>
        )}

        {(sheetPage === 'powers' || sheetPage === 'all') && (
          <div className={sheetPage === 'all' ? 'print-page-break' : ''}>
            <SheetPagePowers
              character={activeCharacter}
              derived={derived}
              onUpdate={updateActiveCharacter}
              onRoll={handleRoll}
            />
          </div>
        )}

        {(sheetPage === 'bio' || sheetPage === 'all') && (
          <div className={sheetPage === 'all' ? 'print-page-break' : ''}>
            <SheetPageBio character={activeCharacter} onUpdate={updateActiveCharacter} />
          </div>
        )}
      </div>

      {/* Floating Bottom-Right Dice Tray with NAT 20 / NAT 1 Highlights */}
      <div className={`no-print fixed bottom-3 z-40 transition-all duration-200 ${inspectorOpen ? 'right-4 lg:right-[25rem]' : 'right-4'}`}>
        {trayOpen && (
          <div className="mb-2 w-72 rounded-lg border border-faction-trim/75 bg-chrome p-3 text-chrome-ink shadow-2xl">
            <div className="mb-2 flex items-center justify-between border-b border-chrome-border pb-1.5">
              <span className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-faction-secondary">
                DICE TRAY
              </span>
              <div className="flex items-center gap-1.5">
                {rollHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearRolls}
                    className="text-chrome-muted hover:text-chrome-ink"
                    title="Clear roll log"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTrayOpen(false)}
                  className="text-chrome-muted hover:text-chrome-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-1">
              {[4, 6, 8, 10, 12, 20, 100].map((sides) => (
                <button
                  key={sides}
                  type="button"
                  onClick={() => {
                    const v = rollDie(sides);
                    const nf = sides === 20 ? (v === 20 ? 'nat20' : v === 1 ? 'nat1' : undefined) : undefined;
                    recordRoll(`d${sides}`, `[${v}] = ${v}`, v, 'normal', nf);
                  }}
                  className="rounded border border-chrome-border bg-chrome-elevated py-1 text-xs font-bold text-faction-secondary hover:border-faction-trim"
                >
                  d{sides}
                </button>
              ))}
            </div>

            {rollHistory.length === 0 ? (
              <p className="py-2 text-center text-xs text-chrome-muted">
                Click any Ability, Save, Skill, Attack, or die above to roll.
              </p>
            ) : (
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {rollHistory.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between rounded border px-2 py-1 text-xs ${
                      r.natFlag === 'nat20'
                        ? 'border-banner-trim bg-banner text-banner-ink'
                        : r.natFlag === 'nat1'
                          ? 'border-danger bg-chrome-elevated'
                          : 'border-chrome-border bg-chrome-elevated'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-sm font-bold ${
                            r.natFlag === 'nat20' ? 'text-banner-ink' : 'text-chrome-ink'
                          }`}
                        >
                          {r.label}
                        </span>
                        {r.natFlag === 'nat20' && (
                          <span className="rounded bg-faction-trim px-1 text-xs font-extrabold text-faction-on-trim">NAT 20</span>
                        )}
                        {r.natFlag === 'nat1' && (
                          <span className="rounded bg-danger px-1 text-xs font-extrabold text-on-accent">NAT 1</span>
                        )}
                        {r.advState === 'advantage' && (
                          <span className="rounded bg-success px-1 text-xs font-bold text-on-accent">ADV</span>
                        )}
                        {r.advState === 'disadvantage' && (
                          <span className="rounded bg-danger px-1 text-xs font-bold text-on-accent">DIS</span>
                        )}
                      </div>
                      <div
                        className={`truncate text-xs ${
                          r.natFlag === 'nat20' ? 'text-banner-muted' : 'text-chrome-muted'
                        }`}
                      >
                        {r.detail}
                      </div>
                    </div>
                    <span
                      className={`ml-2 font-sheet-serif text-lg font-bold ${
                        r.natFlag === 'nat20'
                          ? 'text-banner-ink'
                          : r.natFlag === 'nat1'
                            ? 'text-danger'
                            : 'text-faction-secondary'
                      }`}
                    >
                      {r.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setTrayOpen((v) => !v)}
          className="wow-btn-dark-gold ml-auto flex items-center gap-2 rounded-md border border-faction-trim/75 bg-chrome px-3.5 py-1.5 text-[13px] font-bold uppercase tracking-wider text-faction-secondary shadow-xl transition hover:border-faction-trim"
        >
          <Dices className="h-4 w-4" />
          <span>DICE TRAY{rollHistory[0] ? ` · ${rollHistory[0].total}` : ''}</span>
        </button>
      </div>
    </div>
  );
}
