import { gql } from "@apollo/client";
import * as Apollo from "@apollo/client";
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = {
  [K in keyof T]: T[K];
};
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]?: Maybe<T[SubKey]>;
};
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]: Maybe<T[SubKey]>;
};
export type MakeEmpty<
  T extends { [key: string]: unknown },
  K extends keyof T,
> = { [_ in K]?: never };
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never;
    };
const defaultOptions = {} as const;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  JSON: { input: any; output: any };
};

export type CreateWorkflowInput = {
  description: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  workflowConfig: WorkflowJsonInput;
};

export type Mutation = {
  __typename?: "Mutation";
  createWorkflow: Workflow;
  deleteWorkflow: Scalars["Boolean"]["output"];
  runWorkflow: WorkflowRun;
  updateUser: User;
  updateWorkflow: Workflow;
};

export type MutationCreateWorkflowArgs = {
  input: CreateWorkflowInput;
};

export type MutationDeleteWorkflowArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationRunWorkflowArgs = {
  id: Scalars["ID"]["input"];
  inputs?: InputMaybe<Array<WorkflowValueInput>>;
};

export type MutationUpdateUserArgs = {
  input: UpdateUserInput;
};

export type MutationUpdateWorkflowArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateWorkflowInput;
};

export type ParameterMapping = {
  __typename?: "ParameterMapping";
  description: Scalars["String"]["output"];
  parameterName: Scalars["String"]["output"];
  value?: Maybe<Scalars["JSON"]["output"]>;
  valueId: Scalars["String"]["output"];
};

export type ParameterMappingInput = {
  description: Scalars["String"]["input"];
  parameterName: Scalars["String"]["input"];
  value?: InputMaybe<Scalars["JSON"]["input"]>;
  valueId: Scalars["String"]["input"];
};

export type Query = {
  __typename?: "Query";
  me?: Maybe<User>;
  user?: Maybe<User>;
  workflow?: Maybe<Workflow>;
  workflowRun?: Maybe<WorkflowRun>;
  workflowRuns: Array<WorkflowRun>;
  workflows: Array<Workflow>;
};

export type QueryUserArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryWorkflowArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryWorkflowRunArgs = {
  runId: Scalars["ID"]["input"];
  workflowId: Scalars["ID"]["input"];
};

export type QueryWorkflowRunsArgs = {
  endDate?: InputMaybe<Scalars["String"]["input"]>;
  startDate?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<RunStatus>;
  workflowId: Scalars["ID"]["input"];
};

export enum RunStatus {
  Completed = "COMPLETED",
  Failed = "FAILED",
  Running = "RUNNING",
}

export type TaskRun = {
  __typename?: "TaskRun";
  completedAt?: Maybe<Scalars["String"]["output"]>;
  error?: Maybe<Scalars["String"]["output"]>;
  id: Scalars["ID"]["output"];
  output?: Maybe<Scalars["JSON"]["output"]>;
  startedAt?: Maybe<Scalars["String"]["output"]>;
  status: TaskStatus;
  taskId: Scalars["ID"]["output"];
};

export enum TaskStatus {
  Completed = "COMPLETED",
  Failed = "FAILED",
  Pending = "PENDING",
  Running = "RUNNING",
}

export type UpdateUserInput = {
  name?: InputMaybe<Scalars["String"]["input"]>;
};

export type UpdateWorkflowInput = {
  description?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  workflowConfig?: InputMaybe<WorkflowJsonInput>;
};

export type User = {
  __typename?: "User";
  createdAt: Scalars["String"]["output"];
  email: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  name?: Maybe<Scalars["String"]["output"]>;
  updatedAt: Scalars["String"]["output"];
};

export type Workflow = {
  __typename?: "Workflow";
  collaborators?: Maybe<Array<User>>;
  createdAt: Scalars["String"]["output"];
  description: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  lastRun?: Maybe<Scalars["String"]["output"]>;
  name: Scalars["String"]["output"];
  owner?: Maybe<User>;
  updatedAt: Scalars["String"]["output"];
  workflowConfig: WorkflowJson;
};

export type WorkflowJson = {
  __typename?: "WorkflowJson";
  inputs: Array<ParameterMapping>;
  outputs: Array<ParameterMapping>;
  tasks: Array<WorkflowJsonTask>;
};

export type WorkflowJsonInput = {
  inputs: Array<ParameterMappingInput>;
  outputs: Array<ParameterMappingInput>;
  tasks: Array<WorkflowJsonTaskInput>;
};

export type WorkflowJsonTask = {
  __typename?: "WorkflowJsonTask";
  id: Scalars["String"]["output"];
  inputs: Array<ParameterMapping>;
  outputs: Array<ParameterMapping>;
  type: Scalars["String"]["output"];
};

export type WorkflowJsonTaskInput = {
  id: Scalars["String"]["input"];
  inputs: Array<ParameterMappingInput>;
  outputs: Array<ParameterMappingInput>;
  type: Scalars["String"]["input"];
};

export type WorkflowRun = {
  __typename?: "WorkflowRun";
  completedAt?: Maybe<Scalars["String"]["output"]>;
  duration?: Maybe<Scalars["String"]["output"]>;
  error?: Maybe<Scalars["String"]["output"]>;
  id: Scalars["ID"]["output"];
  initiatedBy?: Maybe<User>;
  output?: Maybe<Scalars["JSON"]["output"]>;
  startedAt: Scalars["String"]["output"];
  status: RunStatus;
  tasks: Array<TaskRun>;
  workflowId: Scalars["ID"]["output"];
};

export type WorkflowValueInput = {
  metadata: WorkflowValueMetadataInput;
  value: Scalars["JSON"]["input"];
};

export type WorkflowValueMetadataInput = {
  description: Scalars["String"]["input"];
  id: Scalars["String"]["input"];
};

export type GetWorkflowsQueryVariables = Exact<{ [key: string]: never }>;

export type GetWorkflowsQuery = {
  __typename?: "Query";
  workflows: Array<{
    __typename?: "Workflow";
    id: string;
    name: string;
    description: string;
    lastRun?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
};

export type GetWorkflowQueryVariables = Exact<{
  id: Scalars["ID"]["input"];
}>;

export type GetWorkflowQuery = {
  __typename?: "Query";
  workflow?: {
    __typename?: "Workflow";
    id: string;
    name: string;
    description: string;
    lastRun?: string | null;
    createdAt: string;
    updatedAt: string;
    workflowConfig: {
      __typename?: "WorkflowJson";
      inputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      outputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      tasks: Array<{
        __typename?: "WorkflowJsonTask";
        id: string;
        type: string;
        inputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
        outputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
      }>;
    };
  } | null;
};

export type GetWorkflowRunsQueryVariables = Exact<{
  workflowId: Scalars["ID"]["input"];
  status?: InputMaybe<RunStatus>;
  startDate?: InputMaybe<Scalars["String"]["input"]>;
  endDate?: InputMaybe<Scalars["String"]["input"]>;
}>;

export type GetWorkflowRunsQuery = {
  __typename?: "Query";
  workflowRuns: Array<{
    __typename?: "WorkflowRun";
    id: string;
    workflowId: string;
    status: RunStatus;
    startedAt: string;
    completedAt?: string | null;
    duration?: string | null;
  }>;
};

export type GetWorkflowRunQueryVariables = Exact<{
  workflowId: Scalars["ID"]["input"];
  runId: Scalars["ID"]["input"];
}>;

export type GetWorkflowRunQuery = {
  __typename?: "Query";
  workflowRun?: {
    __typename?: "WorkflowRun";
    id: string;
    workflowId: string;
    status: RunStatus;
    startedAt: string;
    completedAt?: string | null;
    duration?: string | null;
    output?: any | null;
    error?: string | null;
    tasks: Array<{
      __typename?: "TaskRun";
      id: string;
      taskId: string;
      status: TaskStatus;
      startedAt?: string | null;
      completedAt?: string | null;
      output?: any | null;
      error?: string | null;
    }>;
  } | null;
};

export type CreateWorkflowMutationVariables = Exact<{
  input: CreateWorkflowInput;
}>;

export type CreateWorkflowMutation = {
  __typename?: "Mutation";
  createWorkflow: {
    __typename?: "Workflow";
    id: string;
    name: string;
    description: string;
    workflowConfig: {
      __typename?: "WorkflowJson";
      inputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      outputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      tasks: Array<{
        __typename?: "WorkflowJsonTask";
        id: string;
        type: string;
        inputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
        outputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
      }>;
    };
  };
};

export type UpdateWorkflowMutationVariables = Exact<{
  id: Scalars["ID"]["input"];
  input: UpdateWorkflowInput;
}>;

export type UpdateWorkflowMutation = {
  __typename?: "Mutation";
  updateWorkflow: {
    __typename?: "Workflow";
    id: string;
    name: string;
    description: string;
    workflowConfig: {
      __typename?: "WorkflowJson";
      inputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      outputs: Array<{
        __typename?: "ParameterMapping";
        valueId: string;
        parameterName: string;
        description: string;
        value?: any | null;
      }>;
      tasks: Array<{
        __typename?: "WorkflowJsonTask";
        id: string;
        type: string;
        inputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
        outputs: Array<{
          __typename?: "ParameterMapping";
          valueId: string;
          parameterName: string;
          description: string;
          value?: any | null;
        }>;
      }>;
    };
  };
};

export type DeleteWorkflowMutationVariables = Exact<{
  id: Scalars["ID"]["input"];
}>;

export type DeleteWorkflowMutation = {
  __typename?: "Mutation";
  deleteWorkflow: boolean;
};

export type RunWorkflowMutationVariables = Exact<{
  id: Scalars["ID"]["input"];
  inputs: Array<WorkflowValueInput> | WorkflowValueInput;
}>;

export type RunWorkflowMutation = {
  __typename?: "Mutation";
  runWorkflow: {
    __typename?: "WorkflowRun";
    id: string;
    workflowId: string;
    status: RunStatus;
    startedAt: string;
    completedAt?: string | null;
    output?: any | null;
    error?: string | null;
    tasks: Array<{
      __typename?: "TaskRun";
      id: string;
      taskId: string;
      status: TaskStatus;
      startedAt?: string | null;
      completedAt?: string | null;
      output?: any | null;
      error?: string | null;
    }>;
  };
};

export const GetWorkflowsDocument = gql`
  query GetWorkflows {
    workflows {
      id
      name
      description
      lastRun
      createdAt
      updatedAt
    }
  }
`;

/**
 * __useGetWorkflowsQuery__
 *
 * To run a query within a React component, call `useGetWorkflowsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWorkflowsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWorkflowsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetWorkflowsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetWorkflowsQuery,
    GetWorkflowsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetWorkflowsQuery, GetWorkflowsQueryVariables>(
    GetWorkflowsDocument,
    options
  );
}
export function useGetWorkflowsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetWorkflowsQuery,
    GetWorkflowsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<GetWorkflowsQuery, GetWorkflowsQueryVariables>(
    GetWorkflowsDocument,
    options
  );
}
export function useGetWorkflowsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWorkflowsQuery,
        GetWorkflowsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<GetWorkflowsQuery, GetWorkflowsQueryVariables>(
    GetWorkflowsDocument,
    options
  );
}
export type GetWorkflowsQueryHookResult = ReturnType<
  typeof useGetWorkflowsQuery
>;
export type GetWorkflowsLazyQueryHookResult = ReturnType<
  typeof useGetWorkflowsLazyQuery
>;
export type GetWorkflowsSuspenseQueryHookResult = ReturnType<
  typeof useGetWorkflowsSuspenseQuery
>;
export type GetWorkflowsQueryResult = Apollo.QueryResult<
  GetWorkflowsQuery,
  GetWorkflowsQueryVariables
>;
export const GetWorkflowDocument = gql`
  query GetWorkflow($id: ID!) {
    workflow(id: $id) {
      id
      name
      description
      workflowConfig {
        inputs {
          valueId
          parameterName
          description
          value
        }
        outputs {
          valueId
          parameterName
          description
          value
        }
        tasks {
          id
          type
          inputs {
            valueId
            parameterName
            description
            value
          }
          outputs {
            valueId
            parameterName
            description
            value
          }
        }
      }
      lastRun
      createdAt
      updatedAt
    }
  }
`;

/**
 * __useGetWorkflowQuery__
 *
 * To run a query within a React component, call `useGetWorkflowQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWorkflowQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWorkflowQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGetWorkflowQuery(
  baseOptions: Apollo.QueryHookOptions<
    GetWorkflowQuery,
    GetWorkflowQueryVariables
  > &
    (
      | { variables: GetWorkflowQueryVariables; skip?: boolean }
      | { skip: boolean }
    )
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetWorkflowQuery, GetWorkflowQueryVariables>(
    GetWorkflowDocument,
    options
  );
}
export function useGetWorkflowLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetWorkflowQuery,
    GetWorkflowQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<GetWorkflowQuery, GetWorkflowQueryVariables>(
    GetWorkflowDocument,
    options
  );
}
export function useGetWorkflowSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWorkflowQuery,
        GetWorkflowQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<GetWorkflowQuery, GetWorkflowQueryVariables>(
    GetWorkflowDocument,
    options
  );
}
export type GetWorkflowQueryHookResult = ReturnType<typeof useGetWorkflowQuery>;
export type GetWorkflowLazyQueryHookResult = ReturnType<
  typeof useGetWorkflowLazyQuery
>;
export type GetWorkflowSuspenseQueryHookResult = ReturnType<
  typeof useGetWorkflowSuspenseQuery
>;
export type GetWorkflowQueryResult = Apollo.QueryResult<
  GetWorkflowQuery,
  GetWorkflowQueryVariables
>;
export const GetWorkflowRunsDocument = gql`
  query GetWorkflowRuns(
    $workflowId: ID!
    $status: RunStatus
    $startDate: String
    $endDate: String
  ) {
    workflowRuns(
      workflowId: $workflowId
      status: $status
      startDate: $startDate
      endDate: $endDate
    ) {
      id
      workflowId
      status
      startedAt
      completedAt
      duration
    }
  }
`;

/**
 * __useGetWorkflowRunsQuery__
 *
 * To run a query within a React component, call `useGetWorkflowRunsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWorkflowRunsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWorkflowRunsQuery({
 *   variables: {
 *      workflowId: // value for 'workflowId'
 *      status: // value for 'status'
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useGetWorkflowRunsQuery(
  baseOptions: Apollo.QueryHookOptions<
    GetWorkflowRunsQuery,
    GetWorkflowRunsQueryVariables
  > &
    (
      | { variables: GetWorkflowRunsQueryVariables; skip?: boolean }
      | { skip: boolean }
    )
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetWorkflowRunsQuery, GetWorkflowRunsQueryVariables>(
    GetWorkflowRunsDocument,
    options
  );
}
export function useGetWorkflowRunsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetWorkflowRunsQuery,
    GetWorkflowRunsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetWorkflowRunsQuery,
    GetWorkflowRunsQueryVariables
  >(GetWorkflowRunsDocument, options);
}
export function useGetWorkflowRunsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWorkflowRunsQuery,
        GetWorkflowRunsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetWorkflowRunsQuery,
    GetWorkflowRunsQueryVariables
  >(GetWorkflowRunsDocument, options);
}
export type GetWorkflowRunsQueryHookResult = ReturnType<
  typeof useGetWorkflowRunsQuery
>;
export type GetWorkflowRunsLazyQueryHookResult = ReturnType<
  typeof useGetWorkflowRunsLazyQuery
>;
export type GetWorkflowRunsSuspenseQueryHookResult = ReturnType<
  typeof useGetWorkflowRunsSuspenseQuery
>;
export type GetWorkflowRunsQueryResult = Apollo.QueryResult<
  GetWorkflowRunsQuery,
  GetWorkflowRunsQueryVariables
>;
export const GetWorkflowRunDocument = gql`
  query GetWorkflowRun($workflowId: ID!, $runId: ID!) {
    workflowRun(workflowId: $workflowId, runId: $runId) {
      id
      workflowId
      status
      startedAt
      completedAt
      duration
      output
      error
      tasks {
        id
        taskId
        status
        startedAt
        completedAt
        output
        error
      }
    }
  }
`;

/**
 * __useGetWorkflowRunQuery__
 *
 * To run a query within a React component, call `useGetWorkflowRunQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWorkflowRunQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWorkflowRunQuery({
 *   variables: {
 *      workflowId: // value for 'workflowId'
 *      runId: // value for 'runId'
 *   },
 * });
 */
export function useGetWorkflowRunQuery(
  baseOptions: Apollo.QueryHookOptions<
    GetWorkflowRunQuery,
    GetWorkflowRunQueryVariables
  > &
    (
      | { variables: GetWorkflowRunQueryVariables; skip?: boolean }
      | { skip: boolean }
    )
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetWorkflowRunQuery, GetWorkflowRunQueryVariables>(
    GetWorkflowRunDocument,
    options
  );
}
export function useGetWorkflowRunLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetWorkflowRunQuery,
    GetWorkflowRunQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<GetWorkflowRunQuery, GetWorkflowRunQueryVariables>(
    GetWorkflowRunDocument,
    options
  );
}
export function useGetWorkflowRunSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWorkflowRunQuery,
        GetWorkflowRunQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetWorkflowRunQuery,
    GetWorkflowRunQueryVariables
  >(GetWorkflowRunDocument, options);
}
export type GetWorkflowRunQueryHookResult = ReturnType<
  typeof useGetWorkflowRunQuery
>;
export type GetWorkflowRunLazyQueryHookResult = ReturnType<
  typeof useGetWorkflowRunLazyQuery
>;
export type GetWorkflowRunSuspenseQueryHookResult = ReturnType<
  typeof useGetWorkflowRunSuspenseQuery
>;
export type GetWorkflowRunQueryResult = Apollo.QueryResult<
  GetWorkflowRunQuery,
  GetWorkflowRunQueryVariables
>;
export const CreateWorkflowDocument = gql`
  mutation CreateWorkflow($input: CreateWorkflowInput!) {
    createWorkflow(input: $input) {
      id
      name
      description
      workflowConfig {
        inputs {
          valueId
          parameterName
          description
          value
        }
        outputs {
          valueId
          parameterName
          description
          value
        }
        tasks {
          id
          type
          inputs {
            valueId
            parameterName
            description
            value
          }
          outputs {
            valueId
            parameterName
            description
            value
          }
        }
      }
    }
  }
`;
export type CreateWorkflowMutationFn = Apollo.MutationFunction<
  CreateWorkflowMutation,
  CreateWorkflowMutationVariables
>;

/**
 * __useCreateWorkflowMutation__
 *
 * To run a mutation, you first call `useCreateWorkflowMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateWorkflowMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createWorkflowMutation, { data, loading, error }] = useCreateWorkflowMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateWorkflowMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CreateWorkflowMutation,
    CreateWorkflowMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CreateWorkflowMutation,
    CreateWorkflowMutationVariables
  >(CreateWorkflowDocument, options);
}
export type CreateWorkflowMutationHookResult = ReturnType<
  typeof useCreateWorkflowMutation
>;
export type CreateWorkflowMutationResult =
  Apollo.MutationResult<CreateWorkflowMutation>;
export type CreateWorkflowMutationOptions = Apollo.BaseMutationOptions<
  CreateWorkflowMutation,
  CreateWorkflowMutationVariables
>;
export const UpdateWorkflowDocument = gql`
  mutation UpdateWorkflow($id: ID!, $input: UpdateWorkflowInput!) {
    updateWorkflow(id: $id, input: $input) {
      id
      name
      description
      workflowConfig {
        inputs {
          valueId
          parameterName
          description
          value
        }
        outputs {
          valueId
          parameterName
          description
          value
        }
        tasks {
          id
          type
          inputs {
            valueId
            parameterName
            description
            value
          }
          outputs {
            valueId
            parameterName
            description
            value
          }
        }
      }
    }
  }
`;
export type UpdateWorkflowMutationFn = Apollo.MutationFunction<
  UpdateWorkflowMutation,
  UpdateWorkflowMutationVariables
>;

/**
 * __useUpdateWorkflowMutation__
 *
 * To run a mutation, you first call `useUpdateWorkflowMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateWorkflowMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateWorkflowMutation, { data, loading, error }] = useUpdateWorkflowMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateWorkflowMutation(
  baseOptions?: Apollo.MutationHookOptions<
    UpdateWorkflowMutation,
    UpdateWorkflowMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    UpdateWorkflowMutation,
    UpdateWorkflowMutationVariables
  >(UpdateWorkflowDocument, options);
}
export type UpdateWorkflowMutationHookResult = ReturnType<
  typeof useUpdateWorkflowMutation
>;
export type UpdateWorkflowMutationResult =
  Apollo.MutationResult<UpdateWorkflowMutation>;
export type UpdateWorkflowMutationOptions = Apollo.BaseMutationOptions<
  UpdateWorkflowMutation,
  UpdateWorkflowMutationVariables
>;
export const DeleteWorkflowDocument = gql`
  mutation DeleteWorkflow($id: ID!) {
    deleteWorkflow(id: $id)
  }
`;
export type DeleteWorkflowMutationFn = Apollo.MutationFunction<
  DeleteWorkflowMutation,
  DeleteWorkflowMutationVariables
>;

/**
 * __useDeleteWorkflowMutation__
 *
 * To run a mutation, you first call `useDeleteWorkflowMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteWorkflowMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteWorkflowMutation, { data, loading, error }] = useDeleteWorkflowMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteWorkflowMutation(
  baseOptions?: Apollo.MutationHookOptions<
    DeleteWorkflowMutation,
    DeleteWorkflowMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    DeleteWorkflowMutation,
    DeleteWorkflowMutationVariables
  >(DeleteWorkflowDocument, options);
}
export type DeleteWorkflowMutationHookResult = ReturnType<
  typeof useDeleteWorkflowMutation
>;
export type DeleteWorkflowMutationResult =
  Apollo.MutationResult<DeleteWorkflowMutation>;
export type DeleteWorkflowMutationOptions = Apollo.BaseMutationOptions<
  DeleteWorkflowMutation,
  DeleteWorkflowMutationVariables
>;
export const RunWorkflowDocument = gql`
  mutation RunWorkflow($id: ID!, $inputs: [WorkflowValueInput!]!) {
    runWorkflow(id: $id, inputs: $inputs) {
      id
      workflowId
      status
      startedAt
      completedAt
      output
      error
      tasks {
        id
        taskId
        status
        startedAt
        completedAt
        output
        error
      }
    }
  }
`;
export type RunWorkflowMutationFn = Apollo.MutationFunction<
  RunWorkflowMutation,
  RunWorkflowMutationVariables
>;

/**
 * __useRunWorkflowMutation__
 *
 * To run a mutation, you first call `useRunWorkflowMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRunWorkflowMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [runWorkflowMutation, { data, loading, error }] = useRunWorkflowMutation({
 *   variables: {
 *      id: // value for 'id'
 *      inputs: // value for 'inputs'
 *   },
 * });
 */
export function useRunWorkflowMutation(
  baseOptions?: Apollo.MutationHookOptions<
    RunWorkflowMutation,
    RunWorkflowMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<RunWorkflowMutation, RunWorkflowMutationVariables>(
    RunWorkflowDocument,
    options
  );
}
export type RunWorkflowMutationHookResult = ReturnType<
  typeof useRunWorkflowMutation
>;
export type RunWorkflowMutationResult =
  Apollo.MutationResult<RunWorkflowMutation>;
export type RunWorkflowMutationOptions = Apollo.BaseMutationOptions<
  RunWorkflowMutation,
  RunWorkflowMutationVariables
>;
