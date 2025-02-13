interface SearchResult {
  url: string;
  title: string;
  description: string;
  content: string;
}

export class AiClient {
  async search(query: string): Promise<SearchResult[]> {
    // TODO: integrate with search engine
    return [];
  }
}
