import { useI18n, type MessageKey } from '../i18n';
import { paths } from '../router';
import { Glyph, type GlyphName } from './Glyph';
import styles from './Chrome.module.css';

export type TabId = 'home' | 'timeline' | 'insights' | 'settings';

const TABS: ReadonlyArray<{ id: TabId; glyph: GlyphName; href: string; label: MessageKey }> = [
  { id: 'home', glyph: 'home', href: paths.home, label: 'tab.home' },
  { id: 'timeline', glyph: 'timeline', href: paths.timeline, label: 'tab.timeline' },
  { id: 'insights', glyph: 'insights', href: paths.insights, label: 'tab.insights' },
  { id: 'settings', glyph: 'settings', href: paths.settings, label: 'tab.settings' },
];

/**
 * The floating tab capsule. Where `showNew` is set, the screen's one iris
 * circle (create an entry) sits to its right; otherwise the capsule spans the width.
 */
export function TabBar({ current, showNew }: { current: TabId; showNew: boolean }) {
  const { t } = useI18n();
  return (
    <div className={styles.dock}>
      <div className={styles.row}>
        <nav className={styles.tabs} aria-label={t('tab.nav')}>
          {TABS.map((tab) => {
            const isCurrent = tab.id === current;
            return (
              <a
                key={tab.id}
                href={tab.href}
                className={`${styles.tab} ${isCurrent ? styles.current : ''}`}
                aria-current={isCurrent ? 'page' : undefined}
              >
                <span className={styles.pill}>
                  <Glyph name={tab.glyph} size={22} weight={isCurrent ? 'fill' : 'regular'} />
                  <span className={styles.label}>{t(tab.label)}</span>
                </span>
              </a>
            );
          })}
        </nav>
        {showNew ? (
          <a
            className={styles.fab}
            href={paths.newEntry()}
            aria-label={t('fab.new')}
            onClick={() => navigator.vibrate?.(8)}
          >
            <Glyph name="plus" size={24} weight="bold" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
