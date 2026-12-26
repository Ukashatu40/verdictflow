import { useMutation } from '@tanstack/react-query';
import { Play, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router';
import { useAccess } from '../../api/ApiProvider';
import { useDecided, useScenarios } from '../../api/queries';
import type { Scenario } from '../../api/types';
import { VERDICT_ICONS } from '../../ui/Badge';
import { Button, ButtonLink } from '../../ui/Button';
import { Choice } from '../../ui/Choice';
import { DecidedView } from '../../ui/evidence/DecidedView';
import { Failure, Loading, Message } from '../../ui/Message';
import { LANGUAGES, useLanguage } from '../../words/language';
import { fromKobo } from '../../words/money';
import { moment } from '../../words/time';
import { channelWords, VERDICT_WORDS, VERDICTS, verdictOf } from '../../words/verdicts';
import { useTitle } from '../useTitle';
import styles from './StoriesScreen.module.css';

export function StoriesScreen() {
  const { storyId } = useParams();
  const stories = useScenarios();
  const { language, choose } = useLanguage();
  const story = stories.data?.find((s) => s.id === storyId);
  useTitle(story?.texts.en.title ?? 'Payment stories');

  if (stories.isError) return <Failure error={stories.error} onRetry={() => void stories.refetch()} />;
  if (!stories.data) return <Loading what="the stories" />;
  if (!storyId) return <Welcome stories={stories.data} />;
  return (
    <div className={styles.screen}>
      <aside className={styles.side}>
        <div className={styles.language}>
          <Choice legend="Language of the stories" options={LANGUAGES} value={language} onChange={choose} />
        </div>
        <nav aria-label="Stories">
          <ul lang={language}>
            {stories.data.map((s) => (
              <li key={s.id}>
                <NavLink to={`/stories/${s.id}`} className={styles.story}>
                  {s.texts[language].title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className={styles.stage}>
        {story && <Story key={story.id} story={story} />}
        {!story && (
          <Message title="There is no such story">
            <Link to="/stories">See all stories</Link>
          </Message>
        )}
      </div>
    </div>
  );
}

function Welcome({ stories }: { stories: readonly Scenario[] }) {
  const { language, choose } = useLanguage();
  return (
    <div className={styles.welcome}>
      <h1>Would you let this payment through?</h1>
      <p>Each story is a payment in Nigeria. Some are honest, some are fraud. Choose one and play it: the engine decides in a few thousandths of a second, and you see why.</p>
      <Choice legend="Language of the stories" options={LANGUAGES} value={language} onChange={choose} />
      <ul className={styles.shelf} lang={language}>
        {stories.map((s) => (
          <li key={s.id}>
            <h2>
              <Link to={`/stories/${s.id}`}>{s.texts[language].title}</Link>
            </h2>
            <p>{s.texts[language].description}</p>
            <Play size={15} fill="currentColor" aria-hidden="true" />
          </li>
        ))}
      </ul>
      <Outcomes />
    </div>
  );
}

function Outcomes() {
  return (
    <section className={styles.outcomes}>
      <h2>It can answer in four ways</h2>
      <ul>
        {VERDICTS.map((v) => {
          const Icon = VERDICT_ICONS[v];
          return (
            <li key={v} style={{ borderColor: `var(--${v})` }}>
              <Icon size={24} strokeWidth={2} color={`var(--${v}-ink)`} aria-hidden="true" />
              <div>
                <h3>{VERDICT_WORDS[v].sign}</h3>
                <p>{VERDICT_WORDS[v].meaning}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Its state belongs to one story: the parent gives it the id of the story as key. */
function Story({ story }: { story: Scenario }) {
  const { api } = useAccess();
  const { language } = useLanguage();
  const [search, setSearch] = useSearchParams();
  const paymentId = search.get('payment');
  const play = useMutation({
    mutationFn: () => api.play(story.id),
    onSuccess: (id) => setSearch({ payment: id }, { replace: true, preventScrollReset: true }),
  });
  const words = story.texts[language];

  return (
    <article className={styles.article}>
      <div className={styles.head}>
        <Link to="/stories" className={styles.back}>
          All stories
        </Link>
        <div lang={language}>
          <h1>{words.title}</h1>
          <p>{words.description}</p>
        </div>
        <Button aria-disabled={play.isPending} onClick={() => !play.isPending && play.mutate()}>
          {paymentId ? <RotateCcw size={15} aria-hidden="true" /> : <Play size={15} fill="currentColor" aria-hidden="true" />}
          {play.isPending ? 'Deciding…' : paymentId ? 'Play it again' : 'Play this story'}
        </Button>
        {play.isPending && <SlowHint />}
      </div>
      {play.isError && <Failure error={play.error} onRetry={() => play.mutate()} />}
      {!paymentId && !play.isError && <Outcomes />}
      {paymentId && !play.isError && <Result key={paymentId} id={paymentId} />}
    </article>
  );
}

/** The server may have fallen asleep while the page was open. */
function SlowHint() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return <p role="status">{slow && 'The free server had gone to sleep. It needs about a minute.'}</p>;
}

function Result({ id }: { id: string }) {
  const result = useDecided(id);
  if (result.isError) return <Failure error={result.error} onRetry={() => void result.refetch()} />;
  if (!result.data) return <Loading what="the decision" />;
  const { payment, decision, source } = result.data;
  return (
    <div className={styles.result}>
      <p role="status" className="visually-hidden">
        {VERDICT_WORDS[verdictOf(decision.action)].done}, {decision.riskScore ?? 0} of 1000 risk points
      </p>
      <div className={styles.payment}>
        <p>
          <strong>{fromKobo(payment.amountMinor)}</strong> to {payment.merchantName}, {payment.city}. {channelWords(payment.channel)}, {source === 'recorded' ? 'recorded' : 'decided'} {moment(payment.decidedAt)}.
        </p>
        <ButtonLink look="quiet" to={`/payments/${id}`}>
          Open the investigation
        </ButtonLink>
      </div>
      <DecidedView decided={result.data} />
    </div>
  );
}
