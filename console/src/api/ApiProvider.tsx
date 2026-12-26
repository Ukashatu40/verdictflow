import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import { Connection, type Status } from './connection';

interface Access {
  api: ConsoleApi;
  recorded: ConsoleApi;
  status: Status;
  tryAgain: () => void;
}

const AccessContext = createContext<Access | null>(null);

const makeClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: Infinity, // a decision never changes
        refetchOnWindowFocus: false,
        // The request itself already waits for a sleeping server. Missing or refused does not get better by asking again.
        retry: (failures, error) => failures < 1 && error instanceof ApiError && error.kind === 'unreachable',
      },
    },
  });

/** {@code live} is null when the console was built without the address of a server. */
export function ApiProvider({ live, recorded, children }: { live: ConsoleApi | null; recorded: ConsoleApi; children: ReactNode }) {
  const [connection] = useState(() => new Connection(live));
  const [client] = useState(makeClient);
  const status = useSyncExternalStore(connection.subscribe, connection.status);

  useEffect(() => {
    void connection.start();
    return connection.stop;
  }, [connection]);

  const api = live && status === 'live' ? live : recorded;
  return (
    <AccessContext value={{ api, recorded, status, tryAgain: () => void connection.start() }}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </AccessContext>
  );
}

export function useAccess(): Access {
  const access = use(AccessContext);
  if (!access) throw new Error('ApiProvider is missing');
  return access;
}
