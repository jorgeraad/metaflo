import { GraphQLResolveInfo, GraphQLScalarType, GraphQLScalarTypeConfig } from 'graphql';
import { Context } from '../../server';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  JSON: { input: { [key: string]: any }; output: { [key: string]: any }; }
};

export type ArgumentDefinition = {
  __typename?: 'ArgumentDefinition';
  description: Scalars['String']['output'];
};

export type ArgumentDefinitionInput = {
  description: Scalars['String']['input'];
};

export type CreateWorkflowInput = {
  description: Scalars['String']['input'];
  name: Scalars['String']['input'];
  workflowConfig: WorkflowConfigInput;
};

export type Mutation = {
  __typename?: 'Mutation';
  convertToLegacyFormat: Workflow;
  createWorkflow: Workflow;
  deleteWorkflow: Scalars['Boolean']['output'];
  runWorkflow: Scalars['String']['output'];
  updateUser: User;
  updateWorkflow: Workflow;
};


export type MutationConvertToLegacyFormatArgs = {
  id: Scalars['ID']['input'];
};


export type MutationCreateWorkflowArgs = {
  input: CreateWorkflowInput;
};


export type MutationDeleteWorkflowArgs = {
  id: Scalars['ID']['input'];
};


export type MutationRunWorkflowArgs = {
  id: Scalars['ID']['input'];
  inputs: Scalars['JSON']['input'];
};


export type MutationUpdateUserArgs = {
  input: UpdateUserInput;
};


export type MutationUpdateWorkflowArgs = {
  id: Scalars['ID']['input'];
  input: UpdateWorkflowInput;
};

export type ParameterInput = ParameterReference | ParameterValue;

export type ParameterInputUnion = {
  parameterReference?: InputMaybe<ParameterReferenceInput>;
  parameterValue?: InputMaybe<ParameterValueInput>;
};

export type ParameterReference = {
  __typename?: 'ParameterReference';
  reference: Scalars['String']['output'];
  type: Scalars['String']['output'];
};

export type ParameterReferenceInput = {
  reference: Scalars['String']['input'];
  type: Scalars['String']['input'];
};

export type ParameterValue = {
  __typename?: 'ParameterValue';
  type: Scalars['String']['output'];
  value: Scalars['JSON']['output'];
};

export type ParameterValueInput = {
  type: Scalars['String']['input'];
  value: Scalars['JSON']['input'];
};

export type Query = {
  __typename?: 'Query';
  me?: Maybe<User>;
  taskRun?: Maybe<TaskRun>;
  user?: Maybe<User>;
  workflow?: Maybe<Workflow>;
  workflowRun?: Maybe<TaskRun>;
  workflowRuns: Array<TaskRun>;
  workflows: Array<Workflow>;
};


export type QueryTaskRunArgs = {
  id: Scalars['ID']['input'];
};


export type QueryUserArgs = {
  id: Scalars['ID']['input'];
};


export type QueryWorkflowArgs = {
  id: Scalars['ID']['input'];
};


export type QueryWorkflowRunArgs = {
  runId: Scalars['ID']['input'];
  workflowId: Scalars['ID']['input'];
};


export type QueryWorkflowRunsArgs = {
  endDate?: InputMaybe<Scalars['String']['input']>;
  startDate?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<TaskStatus>;
  workflowId: Scalars['ID']['input'];
};

export type ReturnMapping = {
  __typename?: 'ReturnMapping';
  description: Scalars['String']['output'];
  reference: Scalars['String']['output'];
};

export type ReturnMappingInput = {
  description: Scalars['String']['input'];
  reference: Scalars['String']['input'];
};

export type TaskConfig = {
  __typename?: 'TaskConfig';
  id: Scalars['String']['output'];
  inputs: Scalars['JSON']['output'];
  type: Scalars['String']['output'];
};

export type TaskConfigInput = {
  id: Scalars['String']['input'];
  inputs: Scalars['JSON']['input'];
  type: Scalars['String']['input'];
};

export type TaskRun = {
  __typename?: 'TaskRun';
  children?: Maybe<Array<TaskRun>>;
  completedAt?: Maybe<Scalars['String']['output']>;
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  isWorkflowRun?: Maybe<Scalars['Boolean']['output']>;
  output?: Maybe<Scalars['JSON']['output']>;
  parentTaskRunId?: Maybe<Scalars['ID']['output']>;
  rootTaskRunId: Scalars['ID']['output'];
  startedAt?: Maybe<Scalars['String']['output']>;
  status: TaskStatus;
  taskId: Scalars['ID']['output'];
  taskType: Scalars['String']['output'];
  tasks?: Maybe<Array<TaskRun>>;
  workflowId?: Maybe<Scalars['ID']['output']>;
};

export enum TaskStatus {
  Completed = 'COMPLETED',
  Failed = 'FAILED',
  Pending = 'PENDING',
  Running = 'RUNNING'
}

export type UpdateUserInput = {
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateWorkflowInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  workflowConfig?: InputMaybe<WorkflowConfigInput>;
};

export type User = {
  __typename?: 'User';
  createdAt: Scalars['String']['output'];
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['String']['output'];
};

export type Workflow = {
  __typename?: 'Workflow';
  collaborators?: Maybe<Array<User>>;
  createdAt: Scalars['String']['output'];
  description: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  lastRun?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  owner?: Maybe<User>;
  updatedAt: Scalars['String']['output'];
  workflowConfig: WorkflowConfig;
};

export type WorkflowConfig = {
  __typename?: 'WorkflowConfig';
  args: Scalars['JSON']['output'];
  id: Scalars['String']['output'];
  returns: Scalars['JSON']['output'];
  tasks: Array<TaskConfig>;
};

export type WorkflowConfigInput = {
  args: Scalars['JSON']['input'];
  id?: InputMaybe<Scalars['String']['input']>;
  returns: Scalars['JSON']['input'];
  tasks: Array<TaskConfigInput>;
};

export type WorkflowRun = {
  __typename?: 'WorkflowRun';
  completedAt?: Maybe<Scalars['String']['output']>;
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  initiatedBy?: Maybe<User>;
  output?: Maybe<Scalars['JSON']['output']>;
  startedAt: Scalars['String']['output'];
  status: TaskStatus;
  taskId: Scalars['ID']['output'];
  taskType: Scalars['String']['output'];
  tasks: Array<TaskRun>;
};

export type WithIndex<TObject> = TObject & Record<string, any>;
export type ResolversObject<TObject> = WithIndex<TObject>;

export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = {}, TContext = {}, TArgs = {}> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = {}, TContext = {}, TArgs = {}> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = {}, TContext = {}> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = {}, TContext = {}> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = {}, TParent = {}, TContext = {}, TArgs = {}> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

/** Mapping of union types */
export type ResolversUnionTypes<_RefType extends Record<string, unknown>> = ResolversObject<{
  ParameterInput: ( ParameterReference ) | ( ParameterValue );
}>;


/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = ResolversObject<{
  ArgumentDefinition: ResolverTypeWrapper<ArgumentDefinition>;
  ArgumentDefinitionInput: ArgumentDefinitionInput;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  CreateWorkflowInput: CreateWorkflowInput;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  JSON: ResolverTypeWrapper<Scalars['JSON']['output']>;
  Mutation: ResolverTypeWrapper<{}>;
  ParameterInput: ResolverTypeWrapper<ResolversUnionTypes<ResolversTypes>['ParameterInput']>;
  ParameterInputUnion: ParameterInputUnion;
  ParameterReference: ResolverTypeWrapper<ParameterReference>;
  ParameterReferenceInput: ParameterReferenceInput;
  ParameterValue: ResolverTypeWrapper<ParameterValue>;
  ParameterValueInput: ParameterValueInput;
  Query: ResolverTypeWrapper<{}>;
  ReturnMapping: ResolverTypeWrapper<ReturnMapping>;
  ReturnMappingInput: ReturnMappingInput;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TaskConfig: ResolverTypeWrapper<TaskConfig>;
  TaskConfigInput: TaskConfigInput;
  TaskRun: ResolverTypeWrapper<TaskRun>;
  TaskStatus: TaskStatus;
  UpdateUserInput: UpdateUserInput;
  UpdateWorkflowInput: UpdateWorkflowInput;
  User: ResolverTypeWrapper<User>;
  Workflow: ResolverTypeWrapper<Workflow>;
  WorkflowConfig: ResolverTypeWrapper<WorkflowConfig>;
  WorkflowConfigInput: WorkflowConfigInput;
  WorkflowRun: ResolverTypeWrapper<WorkflowRun>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  ArgumentDefinition: ArgumentDefinition;
  ArgumentDefinitionInput: ArgumentDefinitionInput;
  Boolean: Scalars['Boolean']['output'];
  CreateWorkflowInput: CreateWorkflowInput;
  ID: Scalars['ID']['output'];
  JSON: Scalars['JSON']['output'];
  Mutation: {};
  ParameterInput: ResolversUnionTypes<ResolversParentTypes>['ParameterInput'];
  ParameterInputUnion: ParameterInputUnion;
  ParameterReference: ParameterReference;
  ParameterReferenceInput: ParameterReferenceInput;
  ParameterValue: ParameterValue;
  ParameterValueInput: ParameterValueInput;
  Query: {};
  ReturnMapping: ReturnMapping;
  ReturnMappingInput: ReturnMappingInput;
  String: Scalars['String']['output'];
  TaskConfig: TaskConfig;
  TaskConfigInput: TaskConfigInput;
  TaskRun: TaskRun;
  UpdateUserInput: UpdateUserInput;
  UpdateWorkflowInput: UpdateWorkflowInput;
  User: User;
  Workflow: Workflow;
  WorkflowConfig: WorkflowConfig;
  WorkflowConfigInput: WorkflowConfigInput;
  WorkflowRun: WorkflowRun;
}>;

export type ArgumentDefinitionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ArgumentDefinition'] = ResolversParentTypes['ArgumentDefinition']> = ResolversObject<{
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export interface JsonScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['JSON'], any> {
  name: 'JSON';
}

export type MutationResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = ResolversObject<{
  convertToLegacyFormat?: Resolver<ResolversTypes['Workflow'], ParentType, ContextType, RequireFields<MutationConvertToLegacyFormatArgs, 'id'>>;
  createWorkflow?: Resolver<ResolversTypes['Workflow'], ParentType, ContextType, RequireFields<MutationCreateWorkflowArgs, 'input'>>;
  deleteWorkflow?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationDeleteWorkflowArgs, 'id'>>;
  runWorkflow?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<MutationRunWorkflowArgs, 'id' | 'inputs'>>;
  updateUser?: Resolver<ResolversTypes['User'], ParentType, ContextType, RequireFields<MutationUpdateUserArgs, 'input'>>;
  updateWorkflow?: Resolver<ResolversTypes['Workflow'], ParentType, ContextType, RequireFields<MutationUpdateWorkflowArgs, 'id' | 'input'>>;
}>;

export type ParameterInputResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ParameterInput'] = ResolversParentTypes['ParameterInput']> = ResolversObject<{
  __resolveType: TypeResolveFn<'ParameterReference' | 'ParameterValue', ParentType, ContextType>;
}>;

export type ParameterReferenceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ParameterReference'] = ResolversParentTypes['ParameterReference']> = ResolversObject<{
  reference?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type ParameterValueResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ParameterValue'] = ResolversParentTypes['ParameterValue']> = ResolversObject<{
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  value?: Resolver<ResolversTypes['JSON'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  me?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType>;
  taskRun?: Resolver<Maybe<ResolversTypes['TaskRun']>, ParentType, ContextType, RequireFields<QueryTaskRunArgs, 'id'>>;
  user?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType, RequireFields<QueryUserArgs, 'id'>>;
  workflow?: Resolver<Maybe<ResolversTypes['Workflow']>, ParentType, ContextType, RequireFields<QueryWorkflowArgs, 'id'>>;
  workflowRun?: Resolver<Maybe<ResolversTypes['TaskRun']>, ParentType, ContextType, RequireFields<QueryWorkflowRunArgs, 'runId' | 'workflowId'>>;
  workflowRuns?: Resolver<Array<ResolversTypes['TaskRun']>, ParentType, ContextType, RequireFields<QueryWorkflowRunsArgs, 'workflowId'>>;
  workflows?: Resolver<Array<ResolversTypes['Workflow']>, ParentType, ContextType>;
}>;

export type ReturnMappingResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ReturnMapping'] = ResolversParentTypes['ReturnMapping']> = ResolversObject<{
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  reference?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type TaskConfigResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TaskConfig'] = ResolversParentTypes['TaskConfig']> = ResolversObject<{
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  inputs?: Resolver<ResolversTypes['JSON'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type TaskRunResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TaskRun'] = ResolversParentTypes['TaskRun']> = ResolversObject<{
  children?: Resolver<Maybe<Array<ResolversTypes['TaskRun']>>, ParentType, ContextType>;
  completedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  isWorkflowRun?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  output?: Resolver<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  parentTaskRunId?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  rootTaskRunId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  startedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  status?: Resolver<ResolversTypes['TaskStatus'], ParentType, ContextType>;
  taskId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  taskType?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tasks?: Resolver<Maybe<Array<ResolversTypes['TaskRun']>>, ParentType, ContextType>;
  workflowId?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type UserResolvers<ContextType = Context, ParentType extends ResolversParentTypes['User'] = ResolversParentTypes['User']> = ResolversObject<{
  createdAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  email?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type WorkflowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Workflow'] = ResolversParentTypes['Workflow']> = ResolversObject<{
  collaborators?: Resolver<Maybe<Array<ResolversTypes['User']>>, ParentType, ContextType>;
  createdAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  lastRun?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  owner?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType>;
  updatedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  workflowConfig?: Resolver<ResolversTypes['WorkflowConfig'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type WorkflowConfigResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WorkflowConfig'] = ResolversParentTypes['WorkflowConfig']> = ResolversObject<{
  args?: Resolver<ResolversTypes['JSON'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  returns?: Resolver<ResolversTypes['JSON'], ParentType, ContextType>;
  tasks?: Resolver<Array<ResolversTypes['TaskConfig']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type WorkflowRunResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WorkflowRun'] = ResolversParentTypes['WorkflowRun']> = ResolversObject<{
  completedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  initiatedBy?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType>;
  output?: Resolver<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  startedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  status?: Resolver<ResolversTypes['TaskStatus'], ParentType, ContextType>;
  taskId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  taskType?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tasks?: Resolver<Array<ResolversTypes['TaskRun']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type Resolvers<ContextType = Context> = ResolversObject<{
  ArgumentDefinition?: ArgumentDefinitionResolvers<ContextType>;
  JSON?: GraphQLScalarType;
  Mutation?: MutationResolvers<ContextType>;
  ParameterInput?: ParameterInputResolvers<ContextType>;
  ParameterReference?: ParameterReferenceResolvers<ContextType>;
  ParameterValue?: ParameterValueResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReturnMapping?: ReturnMappingResolvers<ContextType>;
  TaskConfig?: TaskConfigResolvers<ContextType>;
  TaskRun?: TaskRunResolvers<ContextType>;
  User?: UserResolvers<ContextType>;
  Workflow?: WorkflowResolvers<ContextType>;
  WorkflowConfig?: WorkflowConfigResolvers<ContextType>;
  WorkflowRun?: WorkflowRunResolvers<ContextType>;
}>;

