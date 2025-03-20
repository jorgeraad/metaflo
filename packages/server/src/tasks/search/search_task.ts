import {
  Task,
  InputParameterMapping,
  OutputParameterMapping,
  TaskContext,
} from "../task";
import { SearchClient } from "../../lib/search_client";
import { SearchTaskInput, SearchTaskOutput } from "./search_schemas";
import { TaskType } from "../../../../shared/types";

export class SearchTask extends Task<SearchTaskInput, SearchTaskOutput> {
  private searchClient: SearchClient;

  constructor(
    id: string,
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[],
    context: TaskContext
  ) {
    super(id, inputParameterMappings, outputParameterMappings, context);
    this.searchClient = new SearchClient();
  }

  protected getTaskType(): TaskType {
    return TaskType.SEARCH;
  }

  async run(inputs: SearchTaskInput): Promise<SearchTaskOutput> {
    const results = await this.searchClient.search(inputs.searchQuery.value);

    return {
      searchResults: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description,
        },
        value: results,
      },
    };
  }
}
