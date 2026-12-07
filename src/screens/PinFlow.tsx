import { useRef, useState } from 'react';
import { createLockRecord, verifyPin } from '../domain/pin';
import { useI18n, type MessageKey } from '../i18n';
import { useStore } from '../state/context';
import { PinScreen } from '../ui/PinPad';
import { useToast } from '../ui/Toast';

export type PinFlowKind = 'enable' | 'change' | 'disable';
type Step = 'current' | 'create' | 'confirm';

const FIRST_STEP: Record<PinFlowKind, Step> = { enable: 'create', change: 'current', disable: 'current' };

/**
 * Setting up, changing and removing the passcode, as one full-screen flow:
 * - enable:  create → confirm
 * - change:  current → create → confirm
 * - disable: current
 */
export function PinFlow({ kind, onClose }: { kind: PinFlowKind; onClose: () => void }) {
  const { t } = useI18n();
  const store = useStore();
  const toast = useToast();
  const [step, setStep] = useState<Step>(FIRST_STEP[kind]);
  const [error, setError] = useState<string | null>(null);
  const firstEntry = useRef('');

  const finish = (message: MessageKey) => {
    toast.show(t(message));
    onClose();
  };

  const submit = async (pin: string): Promise<boolean> => {
    if (step === 'current') {
      const record = store.getState().settings.lock;
      if (record && !(await verifyPin(pin, record))) {
        setError(t('lock.wrong'));
        return false;
      }
      setError(null);
      if (kind === 'disable') {
        store.updateSettings({ lock: null });
        finish('settings.lock.disabled');
      } else {
        setStep('create');
      }
      return true;
    }

    if (step === 'create') {
      firstEntry.current = pin;
      setError(null);
      setStep('confirm');
      return true;
    }

    // confirm
    if (pin !== firstEntry.current) {
      firstEntry.current = '';
      setError(t('pin.mismatch'));
      setStep('create');
      return false;
    }
    store.updateSettings({ lock: await createLockRecord(pin) });
    finish(kind === 'change' ? 'settings.lock.changed' : 'settings.lock.enabled');
    return true;
  };

  const copy: Record<Step, { title: string; hint: string }> = {
    current: { title: t('pin.current'), hint: t('pin.current.hint') },
    create: { title: t(kind === 'change' ? 'pin.new' : 'pin.create'), hint: t('pin.create.hint') },
    confirm: { title: t('pin.confirm'), hint: t('pin.confirm.hint') },
  };

  return <PinScreen title={copy[step].title} hint={copy[step].hint} error={error} onSubmit={submit} onClose={onClose} />;
}
