import { customsearch_v1 } from '@googleapis/customsearch';
import 'dotenv/config';

const MAX_RESULTS = 5; // Maximum number of results to return

interface SearchResult {
  url: string;
  title: string;
  description: string;
  content: string;
}

export class SearchClient {
  private customSearch: customsearch_v1.Customsearch;

  constructor() {
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!apiKey) {
      throw new Error('GOOGLE_SEARCH_API_KEY is not set');
    }

    if (!searchEngineId) {
      throw new Error('GOOGLE_SEARCH_ENGINE_ID is not set');
    }

    this.customSearch = new customsearch_v1.Customsearch({});
  }

  async search(query: string, limit: number = MAX_RESULTS): Promise<SearchResult[]> {
    try {
      const response = await this.customSearch.cse.list({
        q: query,
        cx: process.env.GOOGLE_SEARCH_ENGINE_ID,
        key: process.env.GOOGLE_SEARCH_API_KEY,
        num: Math.min(limit, 10), // Google API max is 10
      });

      if (!response.data.items) {
        return [];
      }

      return response.data.items.slice(0, limit).map((item: customsearch_v1.Schema$Result) => ({
        url: item.link || '',
        title: item.title || '',
        description: item.snippet || '',
        content: item.htmlSnippet?.replace(/<\/?b>/g, '') || ''
      }));
    } catch (error) {
      console.error('Search failed:', error);
      throw new Error('Search request failed');
    }
  }
}
