import { Workflow } from "./model/workflow";
import { LlmTask } from "./tasks/llm_task";
import { SearchTask } from "./tasks/search_task";
import { ParameterMapping } from "./tasks/task";

export class WorkflowFactory {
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
