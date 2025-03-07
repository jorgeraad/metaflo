'use client';

import { ApolloClient, ApolloProvider, InMemoryCache } from '@apollo/client';
import { client } from './services/workflowService';
import React from 'react';

export function ApolloWrapper({ children }: React.PropsWithChildren) {
  return (
    <ApolloProvider client={client}>
      {children}
    </ApolloProvider>
  );
} 