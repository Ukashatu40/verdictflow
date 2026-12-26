import { HashRouter, Route, Routes } from 'react-router';
import { ApiProvider } from './api/ApiProvider';
import type { ConsoleApi } from './api/ConsoleApi';
import { FeedScreen } from './screens/FeedScreen';
import { PaymentScreen } from './screens/PaymentScreen';
import { SimulatorScreen } from './screens/SimulatorScreen';
import { Shell } from './ui/Shell';
import { Message } from './ui/Message';
import { LanguageProvider } from './words/language';

/** Addresses after a #: GitHub Pages knows only one page. */
export function App({ live, recorded }: { live: ConsoleApi | null; recorded: ConsoleApi }) {
  return (
    <ApiProvider live={live} recorded={recorded}>
      <LanguageProvider>
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<SimulatorScreen />} />
              <Route path="stories/:storyId" element={<SimulatorScreen />} />
              <Route path="live" element={<FeedScreen />} />
              <Route path="payments/:paymentId" element={<PaymentScreen />} />
              <Route path="*" element={<Message title="There is no such page"><a href="#/">Go to the stories</a></Message>} />
            </Route>
          </Routes>
        </HashRouter>
      </LanguageProvider>
    </ApiProvider>
  );
}
