import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from "./task";
import { SearchClient } from "../lib/search_client";

export interface SearchQueryValue extends Value<{ searchQuery: string }> { }
export interface SearchResultsValue extends Value<Array<{ url: string; title: string; description: string; content: string }>> { }

export interface SearchTaskInputs extends TaskInputs {
  searchQuery: SearchQueryValue;
}

export interface SearchTaskOutputs extends TaskOutputs {
  searchResults: SearchResultsValue;
}

export class SearchTask extends Task<SearchTaskInputs, SearchTaskOutputs> {
  private searchClient: SearchClient;

  constructor(
    id: string,
    dependsOn: Task<any, any>[] = [],
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[]
  ) {
    super(id, dependsOn, inputParameterMappings, outputParameterMappings);
    this.searchClient = new SearchClient();
  }

  protected getRequiredInputParameters(): string[] {
    return ["searchQuery"];
  }

  protected getRequiredOutputParameters(): string[] {
    return ["searchResults"];
  }

  async run(inputs: SearchTaskInputs): Promise<SearchTaskOutputs> {
    if (!inputs.searchQuery?.value?.searchQuery || typeof inputs.searchQuery.value.searchQuery !== 'string') {
      throw new Error(`Invalid search query format for task ${this.id}. Expected { value: { query: string } } but got ${JSON.stringify(inputs.searchQuery)}`);
    }

    const results = await this.searchClient.search(inputs.searchQuery.value.searchQuery);

    return {
      searchResults: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description
        },
        value: results // Now returning all results instead of just the first one
      }
    };
  }
}
