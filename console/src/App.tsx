import { HashRouter, Link, Navigate, Route, Routes } from 'react-router';
import { ApiProvider } from './api/ApiProvider';
import type { ConsoleApi } from './api/ConsoleApi';
import { AnalyticsScreen } from './screens/analytics/AnalyticsScreen';
import { CasesScreen } from './screens/cases/CasesScreen';
import { InvestigationScreen } from './screens/investigation/InvestigationScreen';
import { OverviewScreen } from './screens/overview/OverviewScreen';
import { PaymentsScreen } from './screens/payments/PaymentsScreen';
import { RulesScreen } from './screens/rules/RulesScreen';
import { ServicesScreen } from './screens/services/ServicesScreen';
import { StoriesScreen } from './screens/stories/StoriesScreen';
import { Message } from './ui/Message';
import { Shell } from './ui/shell/Shell';
import { LanguageProvider } from './words/language';

/** Addresses after a #: GitHub Pages knows only one page. */
export function App({ live, recorded }: { live: ConsoleApi | null; recorded: ConsoleApi }) {
  return (
    <ApiProvider live={live} recorded={recorded}>
      <LanguageProvider>
        {/* Without transitions: a filter lives in the address, and its field must follow every key at once. */}
        <HashRouter useTransitions={false}>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<OverviewScreen />} />
              <Route path="live" element={<PaymentsScreen />} />
              <Route path="payments" element={<Navigate to="/live" replace />} />
              <Route path="payments/:paymentId" element={<InvestigationScreen />} />
              <Route path="cases/:caseId?" element={<CasesScreen />} />
              <Route path="rules/:ruleId?" element={<RulesScreen />} />
              <Route path="analytics" element={<AnalyticsScreen />} />
              <Route path="stories/:storyId?" element={<StoriesScreen />} />
              <Route path="services" element={<ServicesScreen />} />
              <Route path="*" element={<Message title="There is no such page"><Link to="/">Go to the overview</Link></Message>} />
            </Route>
          </Routes>
        </HashRouter>
      </LanguageProvider>
    </ApiProvider>
  );
}
