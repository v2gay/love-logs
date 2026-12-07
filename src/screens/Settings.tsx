import { useRef, useState, type ChangeEvent } from 'react';
import { useNow } from '../app/clock';
import { downloadTextFile, readTextFile } from '../app/files';
import { exportFileName, parseBackup, serializeBackup } from '../domain/backup';
import { entriesToCsv, type CsvLabels } from '../domain/csv';
import {
  AUTO_LOCK_OPTIONS,
  LANGUAGE_PREFERENCES,
  type AutoLockSeconds,
  type LanguagePreference,
  type ThemePreference,
} from '../domain/types';
import { useI18n } from '../i18n';
import { useEntries, useSettings, useStore } from '../state/context';
import { Switch } from '../ui/Controls';
import { RootTitle, Screen, SectionLabel, Stack, StatusLine, rise } from '../ui/Layout';
import { FactRow, ListCard, ListRow } from '../ui/Lists';
import { useSheet, type SheetAction } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { PinFlow, type PinFlowKind } from './PinFlow';

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function Settings() {
  const i18n = useI18n();
  const { t, tn } = i18n;
  const store = useStore();
  const settings = useSettings();
  const entries = useEntries();
  const sheet = useSheet();
  const toast = useToast();
  const now = useNow();
  const [flow, setFlow] = useState<PinFlowKind | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const pick = <T extends string | number>(
    title: string,
    options: ReadonlyArray<{ value: T; label: string }>,
    current: T,
    choose: (value: T) => void,
  ) => {
    const actions: SheetAction[] = options.map((option) => ({
      label: option.label,
      selected: option.value === current,
      onSelect: () => choose(option.value),
    }));
    sheet.open({ title, actions });
  };

  const openLockOptions = () => {
    if (!settings.lock) {
      setFlow('enable');
      return;
    }
    sheet.open({
      title: t('settings.lock'),
      message: t('settings.lock.note'),
      actions: [
        { label: t('settings.lock.change'), glyph: 'pencil', hue: 'blue', onSelect: () => setFlow('change') },
        { label: t('settings.lock.turnOff'), glyph: 'unlock', destructive: true, onSelect: () => setFlow('disable') },
      ],
    });
  };

  const exportBackup = () => {
    downloadTextFile(exportFileName(now, 'json'), serializeBackup(entries, now), 'application/json');
    toast.show(t('settings.exported'));
  };

  const exportCsv = () => {
    // The header and the mood and protection columns are written in the app's language.
    const labels: CsvLabels = {
      column: (column) => t(`csv.${column}`),
      mood: (mood) => t(`mood.${mood}`),
      protection: (protection) => t(`protection.${protection}`),
    };
    downloadTextFile(exportFileName(now, 'csv'), entriesToCsv(entries, labels), 'text/csv;charset=utf-8');
    toast.show(t('settings.exportedCsv'));
  };

  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Allows choosing the same file again later.
    input.value = '';
    if (!file) return;
    const text = await readTextFile(file);
    if (text === null) {
      toast.show(t('settings.import.unreadable'));
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) {
      toast.show(t(`settings.import.${result.reason}`));
      return;
    }
    const merged = store.mergeEntries(result.entries);
    const summary = t('settings.imported', { added: merged.added, updated: merged.updated });
    toast.show(result.skipped > 0 ? `${summary} · ${t('settings.imported.skipped', { skipped: result.skipped })}` : summary);
  };

  const confirmErase = () => {
    sheet.open({
      title: t('settings.erase.title'),
      message: t('settings.erase.message', { count: tn('entriesLower', entries.length) }),
      cancelLabel: t('common.cancel'),
      actions: [
        {
          label: t('settings.erase.confirm'),
          glyph: 'trash',
          destructive: true,
          onSelect: () => {
            store.eraseEntries();
            toast.show(t('settings.erased'));
          },
        },
      ],
    });
  };

  return (
    <Screen>
      <RootTitle title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <Stack>
        <div {...rise(0)}>
          <SectionLabel>{t('settings.privacy')}</SectionLabel>
        </div>
        <ListCard {...rise(1)}>
          <ListRow
            glyph="lock"
            hue="blue"
            label={t('settings.lock')}
            value={settings.lock ? t('common.on') : t('common.off')}
            chevron
            onClick={openLockOptions}
          />
          {settings.lock ? (
            <ListRow
              glyph="timer"
              hue="teal"
              label={t('settings.autoLock')}
              value={t(`settings.autoLock.${settings.autoLockSec}`)}
              chevron
              onClick={() =>
                pick<AutoLockSeconds>(
                  t('settings.autoLock'),
                  AUTO_LOCK_OPTIONS.map((value) => ({ value, label: t(`settings.autoLock.${value}`) })),
                  settings.autoLockSec,
                  (autoLockSec) => store.updateSettings({ autoLockSec }),
                )
              }
            />
          ) : null}
          <ListRow
            glyph="eyeSlash"
            hue="rose"
            label={t('settings.hideNotes')}
            trailing={
              <Switch
                checked={settings.hideNotes}
                label={t('settings.hideNotes')}
                onChange={(hideNotes) => store.updateSettings({ hideNotes })}
              />
            }
          />
        </ListCard>

        <div {...rise(2)}>
          <SectionLabel>{t('settings.appearance')}</SectionLabel>
        </div>
        <ListCard {...rise(3)}>
          <ListRow
            glyph="appearance"
            hue="apricot"
            label={t('settings.theme')}
            value={t(`settings.theme.${settings.theme}`)}
            chevron
            onClick={() =>
              pick<ThemePreference>(
                t('settings.theme'),
                THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) })),
                settings.theme,
                (theme) => store.updateSettings({ theme }),
              )
            }
          />
          <ListRow
            glyph="language"
            hue="blue"
            label={t('settings.language')}
            value={t(`settings.language.${settings.language}`)}
            chevron
            onClick={() =>
              pick<LanguagePreference>(
                t('settings.language'),
                LANGUAGE_PREFERENCES.map((value) => ({ value, label: t(`settings.language.${value}`) })),
                settings.language,
                (language) => store.updateSettings({ language }),
              )
            }
          />
        </ListCard>

        <div {...rise(4)}>
          <SectionLabel>{t('settings.data')}</SectionLabel>
        </div>
        <ListCard {...rise(5)}>
          <ListRow glyph="download" hue="teal" label={t('settings.export')} chevron onClick={exportBackup} />
          <ListRow glyph="csv" hue="apricot" label={t('settings.exportCsv')} chevron onClick={exportCsv} />
          <ListRow
            glyph="upload"
            hue="blue"
            label={t('settings.import')}
            chevron
            onClick={() => fileInput.current?.click()}
          />
          <ListRow glyph="trash" label={t('settings.erase')} destructive onClick={confirmErase} />
        </ListCard>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label={t('settings.import')}
          onChange={(event) => void importBackup(event)}
        />

        <div {...rise(6)}>
          <SectionLabel>{t('settings.about')}</SectionLabel>
        </div>
        <ListCard {...rise(7)}>
          <FactRow label={t('settings.version')} value={__APP_VERSION__} />
          <FactRow label={t('settings.storage')} value={t('settings.storage.value')} />
        </ListCard>

        <div {...rise(8)}>
          <StatusLine>{t('settings.lock.note')}</StatusLine>
        </div>
      </Stack>

      {flow ? <PinFlow kind={flow} onClose={() => setFlow(null)} /> : null}
    </Screen>
  );
}
