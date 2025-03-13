import { customsearch_v1 } from "@googleapis/customsearch";
import "dotenv/config";
import { ContentExtractor } from "../tasks/search/content_extractor";

const MAX_RESULTS = 5; // Maximum number of results to return

interface SearchResult {
  url: string;
  title: string;
  description: string;
  content: string;
}

export class SearchClient {
  private customSearch: customsearch_v1.Customsearch;
  private contentExtractor: ContentExtractor;

  constructor() {
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!apiKey) {
      throw new Error("GOOGLE_SEARCH_API_KEY is not set");
    }

    if (!searchEngineId) {
      throw new Error("GOOGLE_SEARCH_ENGINE_ID is not set");
    }

    this.customSearch = new customsearch_v1.Customsearch({});
    this.contentExtractor = new ContentExtractor();
  }

  async search(
    query: string,
    limit: number = MAX_RESULTS
  ): Promise<SearchResult[]> {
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

      const results = response.data.items
        .slice(0, limit)
        .map((item: customsearch_v1.Schema$Result) => ({
          url: item.link || "",
          title: item.title || "",
          description: item.snippet || "",
          content: item.htmlSnippet?.replace(/<\/?b>/g, "") || "",
        }));

      const resultsWithContent = await Promise.allSettled(
        results.map(async (result) => {
          try {
            if (result.url) {
              const extracted = await this.contentExtractor.extract(result.url);
              return {
                ...result,
                content: extracted.textContent,
              };
            }
            return result;
          } catch (error) {
            console.error(
              `Failed to extract content for ${result.url}:`,
              error
            );
            return result;
          }
        })
      );

      return resultsWithContent.map((settledResult, index) =>
        settledResult.status === "fulfilled"
          ? settledResult.value
          : results[index]
      );
    } catch (error) {
      console.error("Search failed:", error);
      throw new Error("Search request failed");
    }
  }
}
