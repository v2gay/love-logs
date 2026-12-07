import { useI18n } from '../i18n';
import { goBack, navigate, paths } from '../router';
import { Chip, ControlCircle } from '../ui/Controls';
import { EmptyCard } from '../ui/EmptyCard';
import { Screen, ScreenTitle, Stack, TopBar } from '../ui/Layout';

/** Shown when a link points at an entry that is gone (deleted, or never imported). */
export function MissingEntry() {
  const { t } = useI18n();
  return (
    <Screen plain>
      <TopBar leading={<ControlCircle icon="back" label={t('common.back')} onClick={() => goBack(paths.timeline)} />} />
      <ScreenTitle title={t('detail.notFound.title')} />
      <Stack>
        <EmptyCard
          glyph="info"
          action={
            <Chip selected={false} onClick={() => navigate(paths.timeline, { replace: true })}>
              {t('detail.notFound.back')}
            </Chip>
          }
        >
          {t('detail.notFound.body')}
        </EmptyCard>
      </Stack>
    </Screen>
  );
}
