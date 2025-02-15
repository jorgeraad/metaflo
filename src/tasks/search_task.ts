import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from "./task";
import { AiClient } from "../lib/search_client";

export interface SearchQueryValue extends Value<{ query: string }> { }
export interface SearchResultValue extends Value<{ url: string; title: string; description: string; content: string }> { }

export interface SearchTaskInputs extends TaskInputs {
  searchQuery: SearchQueryValue;  // Task-specific parameter name
}

export interface SearchTaskOutputs extends TaskOutputs {
  searchResults: SearchResultValue;  // Task-specific parameter name
}

export class SearchTask extends Task<SearchTaskInputs, SearchTaskOutputs> {
  private searchClient: AiClient;

  constructor(
    id: string,
    dependsOn: Task<any, any>[] = [],
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[]
  ) {
    super(id, dependsOn, inputParameterMappings, outputParameterMappings);
    this.searchClient = new AiClient();
  }

  protected getRequiredInputParameters(): string[] {
    return ["searchQuery"];
  }

  protected getRequiredOutputParameters(): string[] {
    return ["searchResults"];
  }

  async run(inputs: SearchTaskInputs): Promise<SearchTaskOutputs> {
    const results = await this.searchClient.search(inputs.searchQuery.value.query);

    return {
      searchResults: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description
        },
        value: results[0] // Just take first result for simplicity
      }
    };
  }
}
