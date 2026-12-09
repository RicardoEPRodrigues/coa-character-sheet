import type { CharacterState, DerivedCharacterStats } from '../../types/index.js';
import type { AdvState } from '../../components/shared/sheetUtils.js';
import { SheetPaperFrame } from '../../components/sheet/SheetOrnaments.js';
import { CoreLeftColumn } from '../../components/sheet/CoreLeftColumn.js';
import { CoreMiddleColumn } from '../../components/sheet/CoreMiddleColumn.js';
import { CoreRightColumn } from '../../components/sheet/CoreRightColumn.js';

export function SheetPageCore({
  character,
  derived,
  onUpdate,
  onRoll,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
  onRoll: (label: string, detail: string, total: number, advState?: AdvState, natFlag?: 'nat20' | 'nat1') => void;
}) {
  return (
    <SheetPaperFrame>
      <div className="sheet-cols">
        <CoreLeftColumn character={character} derived={derived} onUpdate={onUpdate} onRoll={onRoll} />
        <CoreMiddleColumn character={character} derived={derived} onUpdate={onUpdate} onRoll={onRoll} />
        <CoreRightColumn character={character} derived={derived} onUpdate={onUpdate} onRoll={onRoll} />
      </div>
    </SheetPaperFrame>
  );
}
