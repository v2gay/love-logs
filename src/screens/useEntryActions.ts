import { useCallback } from 'react';
import type { Entry } from '../domain/types';
import { useI18n } from '../i18n';
import { navigate, paths } from '../router';
import { useStore } from '../state/context';
import { useSheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';

interface OpenOptions {
  /** Offer "View Entry"; leave it out where the entry is already open. */
  includeView?: boolean;
  afterDelete?: () => void;
}

/** The sheet of things you can do to one entry, shared by the feed and the detail screen. */
export function useEntryActions() {
  const { t } = useI18n();
  const sheet = useSheet();
  const store = useStore();
  const toast = useToast();

  const confirmDelete = useCallback(
    (entry: Entry, afterDelete?: () => void) => {
      sheet.open({
        title: t('entry.deleteTitle'),
        message: t('entry.deleteMessage'),
        cancelLabel: t('common.cancel'),
        actions: [
          {
            label: t('entry.delete'),
            glyph: 'trash',
            destructive: true,
            onSelect: () => {
              store.deleteEntry(entry.id);
              toast.show(t('entry.deleted'));
              afterDelete?.();
            },
          },
        ],
      });
    },
    [sheet, store, toast, t],
  );

  const open = useCallback(
    (entry: Entry, { includeView = false, afterDelete }: OpenOptions = {}) => {
      sheet.open({
        title: t('entry.actions'),
        actions: [
          ...(includeView
            ? [
                {
                  label: t('entry.view'),
                  glyph: 'timeline' as const,
                  hue: 'blue' as const,
                  onSelect: () => navigate(paths.detail(entry.id)),
                },
              ]
            : []),
          {
            label: t('entry.edit'),
            glyph: 'pencil',
            hue: 'blue',
            onSelect: () => navigate(paths.edit(entry.id)),
          },
          {
            label: t('entry.delete'),
            glyph: 'trash',
            destructive: true,
            onSelect: () => confirmDelete(entry, afterDelete),
          },
        ],
      });
    },
    [sheet, t, confirmDelete],
  );

  return { open, confirmDelete };
}
