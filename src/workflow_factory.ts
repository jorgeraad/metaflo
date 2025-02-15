import { Workflow } from "./model/workflow";
import { LlmTask } from "./tasks/llm_task";
import { SearchTask } from "./tasks/search_task";
import { ParameterMapping, Task } from "./tasks/task";
import Ajv from "ajv";
import * as fs from 'fs/promises';
import * as path from 'path';

interface WorkflowDefinition {
  id: string;
  inputs: ParameterMapping[];
  outputs: ParameterMapping[];
  tasks: TaskDefinition[];
}

interface TaskDefinition {
  id: string;
  type: 'LLM' | 'SEARCH';
  dependsOn: string[];
  inputs: ParameterMapping[];
  outputs: ParameterMapping[];
}

export class WorkflowFactory {
  private static async loadSchema(): Promise<object> {
    const schemaPath = path.join(__dirname, '../workflow-schema.json');
    const schemaContent = await fs.readFile(schemaPath, 'utf-8');
    return JSON.parse(schemaContent);
  }

  static async fromJson(filePath: string): Promise<Workflow> {
    // Load and validate the workflow definition
    const content = await fs.readFile(filePath, 'utf-8');
    const definition = JSON.parse(content) as WorkflowDefinition;

    const schema = await WorkflowFactory.loadSchema();
    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    if (!validate(definition)) {
      throw new Error(`Invalid workflow definition: ${JSON.stringify(validate.errors)}`);
    }

    // Create a map to store tasks by ID for dependency resolution
    const tasksById = new Map<string, Task>();

    // First pass: Create all tasks without dependencies
    for (const taskDef of definition.tasks) {
      const task = WorkflowFactory.createTask(taskDef);
      tasksById.set(taskDef.id, task);
    }

    // Second pass: Set up dependencies
    const tasks: Task[] = [];
    for (const taskDef of definition.tasks) {
      const task = tasksById.get(taskDef.id)!;
      const dependencies = taskDef.dependsOn.map(depId => {
        const depTask = tasksById.get(depId);
        if (!depTask) {
          throw new Error(`Task ${taskDef.id} depends on non-existent task ${depId}`);
        }
        return depTask;
      });
      // Create a new task instance with the resolved dependencies
      tasks.push(WorkflowFactory.createTask(taskDef, dependencies));
    }

    // Create and return the workflow
    return new Workflow(
      definition.inputs,
      definition.outputs,
      tasks
    );
  }

  static toJson(workflow: Workflow): WorkflowDefinition {
    const taskDefs: TaskDefinition[] = workflow.tasks.map(task => ({
      id: task.id,
      type: task instanceof LlmTask ? 'LLM' : 'SEARCH',
      dependsOn: task.dependsOn.map(dep => dep.id),
      inputs: task.inputParameterMappings,
      outputs: task.outputParameterMappings
    }));

    return {
      id: `workflow-${Date.now()}`, // Generate a default ID if none exists
      inputs: workflow.inputMappings,
      outputs: workflow.outputMappings,
      tasks: taskDefs
    };
  }

  private static createTask(taskDef: TaskDefinition, dependencies: Task[] = []): Task {
    switch (taskDef.type) {
      case 'LLM':
        return new LlmTask(
          taskDef.id,
          dependencies,
          taskDef.inputs,
          taskDef.outputs
        );
      case 'SEARCH':
        return new SearchTask(
          taskDef.id,
          dependencies,
          taskDef.inputs,
          taskDef.outputs
        );
      default:
        throw new Error(`Unknown task type: ${taskDef.type}`);
    }
  }

  buildComplexBlogWorkflow(): Workflow {
    // Define all value IDs upfront
    const VALUE_IDS = {
      CODE_CHANGES: "input.code-changes",
      WEB_PAGES: "input.web-pages",
      OUTLINE: "outline.content",
      OUTLINE_QUERY: "outline.query",
      SEARCH_QUERY_PROMPT: "search.query-prompt",
      SEARCH_QUERY: "search.query",
      SEARCH_RESULTS: "search.results",
      DRAFT_POST: "blog.draft",
      DRAFT_QUERY: "blog.draft-query",
      FINAL_POST: "blog.final",
      REFINEMENT_QUERY: "blog.refinement-query"
    };

    // Create outline generation task
    const outlineTask = new LlmTask(
      "outline-generation",
      [],
      [
        {
          valueId: VALUE_IDS.OUTLINE_QUERY,
          parameterName: "mainQuery",
          description: "Instructions for generating the blog post outline"
        },
        {
          valueId: VALUE_IDS.CODE_CHANGES,
          parameterName: "contextCodeChanges",
          description: "Code changes to write about"
        },
        {
          valueId: VALUE_IDS.WEB_PAGES,
          parameterName: "contextWebPages",
          description: "Web pages visited during coding"
        }
      ],
      [
        {
          valueId: VALUE_IDS.OUTLINE,
          parameterName: "generatedContent",
          description: "Blog post outline"
        }
      ]
    );

    // Create search query generation task
    const queryGenTask = new LlmTask(
      "search-query-generation",
      [],
      [
        {
          valueId: VALUE_IDS.SEARCH_QUERY_PROMPT,
          parameterName: "mainQuery",
          description: "Instructions for generating the search query"
        },
        {
          valueId: VALUE_IDS.CODE_CHANGES,
          parameterName: "contextCodeChanges",
          description: "Code changes to generate search query for"
        },
        {
          valueId: VALUE_IDS.WEB_PAGES,
          parameterName: "contextWebPages",
          description: "Web pages to consider for search context"
        }
      ],
      [
        {
          valueId: VALUE_IDS.SEARCH_QUERY,
          parameterName: "generatedContent",
          description: "Generated search query"
        }
      ]
    );

    // Create search task
    const searchTask = new SearchTask(
      "search-execution",
      [queryGenTask],
      [
        {
          valueId: VALUE_IDS.SEARCH_QUERY,
          parameterName: "searchQuery",
          description: "Query to search for"
        }
      ],
      [
        {
          valueId: VALUE_IDS.SEARCH_RESULTS,
          parameterName: "searchResults",
          description: "Search results"
        }
      ]
    );

    // Create draft blog post generation task
    const draftTask = new LlmTask(
      "draft-generation",
      [outlineTask, searchTask],
      [
        {
          valueId: VALUE_IDS.DRAFT_QUERY,
          parameterName: "mainQuery",
          description: "Instructions for writing the draft blog post"
        },
        {
          valueId: VALUE_IDS.CODE_CHANGES,
          parameterName: "contextCodeChanges",
          description: "Code changes to write about"
        },
        {
          valueId: VALUE_IDS.OUTLINE,
          parameterName: "contextOutline",
          description: "Blog post outline to follow"
        },
        {
          valueId: VALUE_IDS.SEARCH_RESULTS,
          parameterName: "contextSearchResults",
          description: "Search results for additional context"
        }
      ],
      [
        {
          valueId: VALUE_IDS.DRAFT_POST,
          parameterName: "generatedContent",
          description: "Draft blog post"
        }
      ]
    );

    // Create final blog post refinement task
    const refinementTask = new LlmTask(
      "post-refinement",
      [draftTask, searchTask],
      [
        {
          valueId: VALUE_IDS.REFINEMENT_QUERY,
          parameterName: "mainQuery",
          description: "Instructions for refining the blog post"
        },
        {
          valueId: VALUE_IDS.DRAFT_POST,
          parameterName: "contextDraftPost",
          description: "Draft blog post to refine"
        },
        {
          valueId: VALUE_IDS.SEARCH_RESULTS,
          parameterName: "contextSearchResults",
          description: "Search results for additional context"
        }
      ],
      [
        {
          valueId: VALUE_IDS.FINAL_POST,
          parameterName: "generatedContent",
          description: "Final refined blog post"
        }
      ]
    );

    // Create workflow with additional input values for LLM task prompts
    return new Workflow(
      [
        {
          valueId: VALUE_IDS.CODE_CHANGES,
          parameterName: "codeChanges",
          description: "Input code changes"
        },
        {
          valueId: VALUE_IDS.WEB_PAGES,
          parameterName: "webPages",
          description: "Input web pages"
        },
        {
          valueId: VALUE_IDS.OUTLINE_QUERY,
          parameterName: "outlinePrompt",
          description: "Instructions for outline generation"
        },
        {
          valueId: VALUE_IDS.SEARCH_QUERY_PROMPT,
          parameterName: "searchQueryPrompt",
          description: "Instructions for search query generation"
        },
        {
          valueId: VALUE_IDS.DRAFT_QUERY,
          parameterName: "draftPrompt",
          description: "Instructions for draft generation"
        },
        {
          valueId: VALUE_IDS.REFINEMENT_QUERY,
          parameterName: "refinementPrompt",
          description: "Instructions for post refinement"
        }
      ],
      [
        {
          valueId: VALUE_IDS.FINAL_POST,
          parameterName: "blogPost",
          description: "Final blog post"
        }
      ],
      [outlineTask, queryGenTask, searchTask, draftTask, refinementTask]
    );
  }
}
