import { Link, useParams, useSearchParams } from 'react-router';
import { useCases } from '../../api/queries';
import type { CaseFile } from '../../api/types';
import { Level } from '../../ui/Badge';
import { Choice } from '../../ui/Choice';
import { Countdown } from '../../ui/Countdown';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { useNow } from '../../ui/useNow';
import { analystName, FINDING_WORDS, STATUS_WORDS } from '../../words/cases';
import { fromKobo } from '../../words/money';
import { useTitle } from '../useTitle';
import { CaseView } from './CaseView';
import styles from './CasesScreen.module.css';

const TABS = { waiting: ['open'], taken: ['assigned', 'escalated'], decided: ['resolved'] } as const satisfies Record<string, readonly CaseFile['status'][]>;
type Tab = keyof typeof TABS;
const TAB_WORDS: Record<Tab, string> = { waiting: 'Waiting', taken: 'In review', decided: 'Decided' };
const isTab = (t: string | null): t is Tab => t !== null && t in TABS;
const inTab = (tab: Tab, file: CaseFile) => (TABS[tab] as readonly string[]).includes(file.status);
const RANK = ['critical', 'high', 'medium', 'low'];

export function CasesScreen() {
  const { caseId } = useParams();
  const [search, setSearch] = useSearchParams();
  const cases = useCases();
  const now = useNow();
  const chosen = cases.data?.find((c) => c.id === caseId);
  const asked = search.get('show');
  // Without a choice the tab follows the open case, also when a decision moves it to another tab.
  const tab: Tab = isTab(asked) ? asked : ((Object.keys(TABS) as Tab[]).find((t) => chosen && inTab(t, chosen)) ?? 'waiting');
  useTitle(chosen ? `Case: ${fromKobo(chosen.amountMinor)} to ${chosen.merchant}` : 'Review queue');

  const all = cases.data ?? [];
  const shown = all.filter((c) => inTab(tab, c)).toSorted((a, b) => (tab === 'decided' ? b.openedAt.localeCompare(a.openedAt) : RANK.indexOf(a.priority) - RANK.indexOf(b.priority) || a.dueAt.localeCompare(b.dueAt)));

  return (
    <div className={styles.screen} data-chosen={caseId ? '' : undefined}>
      <PageHead title="Review queue">
        <p>Payments that the engines would not decide alone. Take a case, look at the evidence, decide. Everybody who opens this demo shares the queue.</p>
      </PageHead>
      {cases.isError && <Failure error={cases.error} onRetry={() => void cases.refetch()} />}
      {cases.isPending && <Loading what="the queue" />}
      {cases.data && (
        <div className={styles.columns}>
          <section className={styles.queue} aria-label="Cases">
            <div className={styles.tabs}>
              <Choice
                legend="Which cases"
                value={tab}
                onChange={(show) => setSearch({ show }, { replace: true })}
                options={(Object.keys(TABS) as Tab[]).map((id) => ({ id, name: TAB_WORDS[id], count: all.filter((c) => inTab(id, c)).length }))}
              />
            </div>
            {shown.length === 0 && (
              <Message title={tab === 'waiting' ? 'Nothing is waiting' : tab === 'taken' ? 'Nobody is reviewing a case' : 'No case has been decided yet'}>
                {tab === 'waiting' && (
                  <p>
                    Play <Link to="/stories/new-phone">a story that is sent to review</Link> or watch the payments for a while.
                  </p>
                )}
              </Message>
            )}
            <ul>
              {shown.map((c) => (
                <li key={c.id}>
                  <Link to={{ pathname: `/cases/${c.id}`, search: isTab(asked) ? `?show=${asked}` : '' }} aria-current={c.id === caseId || undefined} className={styles.item}>
                    <span className={styles.amount}>{fromKobo(c.amountMinor)}</span>
                    <span className={styles.score}>{c.score}</span>
                    <span className={styles.shop}>{c.merchant}</span>
                    <span className={styles.end}>{c.status === 'resolved' ? (c.finding ? FINDING_WORDS[c.finding].done : STATUS_WORDS.resolved) : <Countdown dueAt={c.dueAt} now={now} />}</span>
                    <Level level={c.priority} />
                    <span className={styles.end}>{c.status === 'open' ? 'Nobody yet' : analystName(c.assignee)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <div className={styles.detail}>
            {chosen && <CaseView key={chosen.id} file={chosen} now={now} />}
            {caseId && !chosen && (
              <Message title="This case is not here any more">
                <p>The demo keeps cases for one day.</p>
                <Link to="/cases">Back to the queue</Link>
              </Message>
            )}
            {!caseId && shown.length > 0 && (
              <div className={styles.choose}>
                <Message title="Choose a case">
                  <p>Its evidence and the decisions you can take appear here.</p>
                </Message>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
