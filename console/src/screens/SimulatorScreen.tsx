import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router';
import { useAccess } from '../api/ApiProvider';
import { useDecided, useScenarios } from '../api/queries';
import type { Scenario } from '../api/types';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { DecidedView } from '../ui/DecidedView';
import { Failure, Loading, Message } from '../ui/Message';
import { VerdictSign } from '../ui/VerdictSign';
import { VERDICT_WORDS, VERDICTS, verdictOf } from '../words/verdicts';
import { LANGUAGES, useLanguage } from '../words/language';
import styles from './SimulatorScreen.module.css';
import { useTitle } from './useTitle';

export function SimulatorScreen() {
  const { storyId } = useParams();
  const stories = useScenarios();
  const { language, choose } = useLanguage();
  const story = stories.data?.find((s) => s.id === storyId);
  useTitle(story?.texts.en.title ?? '');

  if (stories.isError) return <Failure error={stories.error} onRetry={() => void stories.refetch()} />;
  if (!stories.data) return <Loading what="the stories" />;
  return (
    <div className={styles.simulator} data-story={storyId ? '' : undefined}>
      <aside className={styles.side}>
        <Choice legend="Language of the stories" options={LANGUAGES} value={language} onChange={choose} />
        <nav aria-label="Stories">
          <ul lang={language}>
            {stories.data.map((s) => (
              <li key={s.id}>
                <NavLink to={`/stories/${s.id}`} className={({ isActive }) => (isActive ? `${styles.story} ${styles.chosen}` : styles.story)}>
                  {s.texts[language].title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className={styles.stage}>
        {!storyId && <Welcome />}
        {story && <Story key={story.id} story={story} />}
        {storyId && !story && (
          <Message title="There is no such story">
            <Link to="/">See all stories</Link>
          </Message>
        )}
      </div>
    </div>
  );
}

function Welcome() {
  return (
    <div className={styles.welcome}>
      <h1>Would you let this payment through?</h1>
      <p>Each story is a payment in Nigeria. Some are honest, some are fraud. Choose one and play it: rules, models and a fraud graph decide in a few thousandths of a second, and you see why.</p>
      <h2>The four answers</h2>
      <ul className={styles.answers}>
        {VERDICTS.map((v) => (
          <li key={v}>
            <VerdictSign verdict={v} size={40} />
            <div>
              <p className={styles.answer}>{VERDICT_WORDS[v].sign}</p>
              <p>{VERDICT_WORDS[v].meaning}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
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
        <Link to="/" className={styles.back}>
          All stories
        </Link>
        <div lang={language}>
          <h1>{words.title}</h1>
          <p className={styles.description}>{words.description}</p>
        </div>
        <Button aria-disabled={play.isPending} onClick={() => !play.isPending && play.mutate()}>
          {play.isPending ? 'Deciding…' : paymentId ? 'Play it again' : 'Play this story'}
        </Button>
        {play.isPending && <SlowHint />}
      </div>
      {play.isError && <Failure error={play.error} onRetry={() => play.mutate()} />}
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
  return (
    <>
      <p role="status" className="visually-hidden">
        {VERDICT_WORDS[verdictOf(result.data.decision.action)].done}, {result.data.decision.riskScore ?? 0} of 1000 risk points
      </p>
      <DecidedView decided={result.data} />
    </>
  );
}
