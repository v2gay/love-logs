import { useState } from 'react';
import { useLock } from '../app/lock';
import { useI18n } from '../i18n';
import { useStore } from '../state/context';
import { PinScreen } from '../ui/PinPad';
import { useSheet } from '../ui/Sheet';
import styles from './LockScreen.module.css';

/** Covers the whole app until the passcode is entered. */
export function LockScreen() {
  const { t } = useI18n();
  const lock = useLock();
  const store = useStore();
  const sheet = useSheet();
  const [error, setError] = useState<string | null>(null);

  const submit = async (pin: string) => {
    const unlocked = await lock.unlock(pin);
    setError(unlocked ? null : t('lock.wrong'));
    return unlocked;
  };

  // A forgotten passcode cannot be recovered; the way out is to start over.
  const forgot = () =>
    sheet.open({
      title: t('lock.forgot.title'),
      message: t('lock.forgot.message'),
      cancelLabel: t('common.cancel'),
      actions: [
        {
          label: t('lock.forgot.confirm'),
          glyph: 'trash',
          destructive: true,
          onSelect: () => store.resetAll(),
        },
      ],
    });

  return (
    <PinScreen
      title={t('lock.prompt')}
      hint={t('app.tagline')}
      error={error}
      onSubmit={submit}
      footer={
        <button type="button" className={styles.forgot} onClick={forgot}>
          {t('lock.forgot')}
        </button>
      }
    />
  );
}
