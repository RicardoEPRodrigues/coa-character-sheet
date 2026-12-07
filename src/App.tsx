import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useProfileStore } from './store/useProfileStore.js';
import { useInspectorStore } from './store/useInspectorStore.js';
import { useHomebrewStore } from './store/useHomebrewStore.js';
import { TopBar } from './components/layout/TopBar.js';
import { ProfileHub } from './pages/ProfileHubPage.js';
import { ThemeGallery } from './pages/ThemeGalleryPage.js';
import { CharacterBuilderWizard } from './components/wizard/CharacterBuilderWizard.js';
import { LevelUpWizard } from './components/wizard/LevelUpWizard.js';
import { CharacterSheetShell } from './pages/sheet/CharacterSheetPage.js';
import { CompendiumModal } from './components/compendium/CompendiumModal.js';
import { RuleInspectorDrawer } from './components/compendium/RuleInspectorDrawer.js';

export function App() {
  const [wizardOpen, setWizardOpen] = useState(false);

  const initializeProfiles = useProfileStore((s) => s.initialize);
  const initializeHomebrew = useHomebrewStore((s) => s.initialize);
  const activeView = useProfileStore((s) => s.activeView);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const loading = useProfileStore((s) => s.loading);
  const statusMessage = useProfileStore((s) => s.statusMessage);
  const error = useProfileStore((s) => s.error);
  const clearNotice = useProfileStore((s) => s.clearNotice);
  const hbError = useHomebrewStore((s) => s.error);
  const clearHbError = useHomebrewStore((s) => s.clearError);
  const toggleCompendium = useInspectorStore((s) => s.toggleCompendium);
  const compendiumOpen = useInspectorStore((s) => s.compendiumOpen);
  const closeCompendium = useInspectorStore((s) => s.closeCompendium);
  const inspectedEntry = useInspectorStore((s) => s.inspectedEntry);
  const closeInspector = useInspectorStore((s) => s.closeInspector);
  const levelUpOpen = useInspectorStore((s) => s.levelUpOpen);
  const closeLevelUp = useInspectorStore((s) => s.closeLevelUp);

  useEffect(() => {
    void initializeHomebrew();
    void initializeProfiles();
  }, [initializeHomebrew, initializeProfiles]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        window.print();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleCompendium();
        return;
      }

      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        if (compendiumOpen) {
          e.preventDefault();
          closeCompendium();
          return;
        }
        if (inspectedEntry) {
          e.preventDefault();
          closeInspector();
          return;
        }
        if (levelUpOpen) {
          e.preventDefault();
          closeLevelUp();
          return;
        }
        if (wizardOpen) {
          e.preventDefault();
          setWizardOpen(false);
          return;
        }
        if (document.querySelector('[data-hoa-modal="true"], [data-hoa-popover="true"]')) {
          return;
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleCompendium,
    compendiumOpen,
    closeCompendium,
    inspectedEntry,
    closeInspector,
    levelUpOpen,
    closeLevelUp,
    wizardOpen,
  ]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-desk text-ink">
      <TopBar onOpenCreate={() => setWizardOpen(true)} />

      <main className="print-container desk-vignette flex-1 overflow-y-auto">
        {(error || hbError || statusMessage) && (
          <div className="no-print mx-auto mt-3 flex w-[min(96%,1680px)] max-w-[1680px] items-center justify-between rounded border border-chrome-border bg-chrome px-4 py-1.5 text-xs text-chrome-ink">
            <span className={error || hbError ? 'font-semibold text-danger' : 'text-chrome-ink'}>
              {error ?? hbError ?? statusMessage}
            </span>
            <button
              type="button"
              onClick={() => {
                clearNotice();
                clearHbError();
              }}
              className="text-chrome-muted hover:text-chrome-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-chrome-muted">
            Loading Champions of Azeroth profiles...
          </div>
        ) : activeView === 'character' && activeCharacter ? (
          <CharacterSheetShell />
        ) : activeView === 'gallery' ? (
          <ThemeGallery />
        ) : (
          <ProfileHub onOpenCreate={() => setWizardOpen(true)} />
        )}
      </main>

      <CharacterBuilderWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />
      <LevelUpWizard />
      <CompendiumModal />
      <RuleInspectorDrawer />
    </div>
  );
}

export default App;
