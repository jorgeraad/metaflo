import { Task, InputParameterMapping, OutputParameterMapping } from "./task";
import { SearchClient } from "../lib/search_client";
import { SearchTaskInput, SearchTaskOutput, taskSchemaMap, searchTaskInputSchema, searchTaskOutputSchema } from "../validation/task_schemas";

export class SearchTask extends Task<SearchTaskInput, SearchTaskOutput> {
  private searchClient: SearchClient;

  constructor(
    id: string,
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[]
  ) {
    super(id, inputParameterMappings, outputParameterMappings);
    this.searchClient = new SearchClient();
  }

  protected getRequiredInputParameters(): string[] {
    return ["searchQuery"];
  }

  protected getRequiredOutputParameters(): string[] {
    return ["searchResults"];
  }

  protected getTaskType() {
    return 'SEARCH' as const;
  }

  async run(inputs: SearchTaskInput): Promise<SearchTaskOutput> {
    // Validate inputs against schema
    searchTaskInputSchema.parse(inputs);

    if (!inputs.searchQuery?.value?.searchQuery || typeof inputs.searchQuery.value.searchQuery !== 'string') {
      throw new Error(`Invalid search query format for task ${this.id}. Expected { value: { searchQuery: string } } but got ${JSON.stringify(inputs.searchQuery)}`);
    }

    const results = await this.searchClient.search(inputs.searchQuery.value.searchQuery);

    const output = {
      searchResults: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description
        },
        value: results
      }
    };

    // Validate output against schema
    searchTaskOutputSchema.parse(output);
    return output;
  }
}
