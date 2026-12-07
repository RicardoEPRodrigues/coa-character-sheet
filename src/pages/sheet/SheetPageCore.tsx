import type { CharacterState, DerivedCharacterStats } from '../../types/index.js';
import type { AdvState } from '../../components/shared/sheetUtils.js';
import { getRaceCrestRelPath } from '../../themes/assetResolver.js';
import { SheetHeader } from '../../components/sheet/SheetHeader.js';
import { SheetPaperFrame } from '../../components/sheet/SheetOrnaments.js';
import { CoreLeftColumn } from '../../components/sheet/CoreLeftColumn.js';
import { CoreMiddleColumn } from '../../components/sheet/CoreMiddleColumn.js';
import { CoreRightColumn } from '../../components/sheet/CoreRightColumn.js';

export function SheetPageCore({
  character,
  derived,
  onUpdate,
  onRoll,
  onOpenLevelUp,
  onRevertLevel,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
  onRoll: (label: string, detail: string, total: number, advState?: AdvState, natFlag?: 'nat20' | 'nat1') => void;
  onOpenLevelUp?: () => void;
  onRevertLevel?: () => void;
}) {
  const raceCrest = getRaceCrestRelPath(
    character.raceId,
    character.subraceId,
    character.specialHeritageId
  );

  return (
    <SheetPaperFrame
      raceCrestRelPath={raceCrest}
      fallbackKey={
        character.raceId === 'blood_elf'
          ? 'blood_elf'
          : character.raceId === 'dracthyr'
            ? 'evoker'
            : 'default'
      }
    >
      <SheetHeader
        character={character}
        derived={derived}
        onUpdate={onUpdate}
        onOpenLevelUp={onOpenLevelUp}
        onRevertLevel={onRevertLevel}
      />

      <div className="sheet-core-grid">
        <CoreLeftColumn
          character={character}
          derived={derived}
          onUpdate={onUpdate}
          onRoll={onRoll}
        />
        <CoreMiddleColumn
          character={character}
          derived={derived}
          onUpdate={onUpdate}
          onRoll={onRoll}
        />
        <CoreRightColumn
          character={character}
          derived={derived}
          onUpdate={onUpdate}
        />
      </div>
    </SheetPaperFrame>
  );
}
