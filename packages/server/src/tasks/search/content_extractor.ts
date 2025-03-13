import axios from "axios";
import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import DOMPurify from "dompurify";

export interface ExtractedContent {
  url: string;
  title: string;
  textContent: string;
  metadata?: {
    author?: string;
    publishDate?: string;
    description?: string;
  };
}

export interface ContentExtractionOptions {
  timeout?: number;
  maxRetries?: number;
  userAgent?: string;
}

const DEFAULT_OPTIONS: ContentExtractionOptions = {
  timeout: 10000,
  maxRetries: 2,
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
};

export class ContentExtractor {
  /**
   * Fetches a webpage and extracts its main content using Readability
   *
   * @param url The URL to extract content from
   * @param options Options for content extraction
   * @returns An object containing the extracted content and metadata
   */
  async extract(
    url: string,
    options: ContentExtractionOptions = {}
  ): Promise<ExtractedContent> {
    // Merge with default options
    const opts = { ...DEFAULT_OPTIONS, ...options };

    let retries = 0;
    let lastError: Error | null = null;

    while (retries <= opts.maxRetries!) {
      try {
        // Fetch the webpage content
        const response = await axios.get(url, {
          headers: {
            "User-Agent": opts.userAgent || DEFAULT_OPTIONS.userAgent,
            Accept: "text/html,application/xhtml+xml,application/xml",
            "Accept-Language": "en-US,en;q=0.9",
          },
          timeout: opts.timeout,
          maxRedirects: 5,
        });

        // Create DOM instance
        const dom = new JSDOM(response.data, { url });
        const document = dom.window.document;

        // Extract basic metadata before Readability potentially removes elements
        const metadata = this.extractBasicMetadata(document);

        // Use Readability to extract the main content
        const reader = new Readability(document, {
          classesToPreserve: ["prettyprint", "code", "pre", "highlight"],
          keepClasses: true,
        });

        const article = reader.parse();
        if (!article) {
          throw new Error(`Failed to extract content from ${url}`);
        }

        // Get content strings
        const title = article.title || document.title || "";
        const textContent = this.cleanupTextContent(article.textContent || "");

        // Return the result
        return {
          url,
          title,
          textContent,
          metadata,
        };
      } catch (error) {
        retries++;
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        lastError = error instanceof Error ? error : new Error(errorMessage);
        console.error(
          `Error extracting content from ${url} (attempt ${retries}):`,
          errorMessage
        );

        if (retries <= opts.maxRetries!) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    }

    throw (
      lastError ||
      new Error(
        `Content extraction failed for ${url} after ${opts.maxRetries} retries`
      )
    );
  }

  /**
   * Cleans up extracted text content for better readability
   */
  private cleanupTextContent(text: string): string {
    return text
      .replace(/\s+/g, " ")
      .replace(/\n+/g, "\n")
      .replace(/\t+/g, " ")
      .trim();
  }

  /**
   * Extract basic metadata from document
   */
  private extractBasicMetadata(
    document: Document
  ): ExtractedContent["metadata"] {
    const metadata: ExtractedContent["metadata"] = {};

    // Helper function to get meta content
    const getMetaContent = (selectors: string[]): string | undefined => {
      for (const selector of selectors) {
        const element = document.querySelector(selector);
        if (element) {
          return element.getAttribute("content") || undefined;
        }
      }
      return undefined;
    };

    // Extract author
    metadata.author = getMetaContent([
      'meta[name="author"]',
      'meta[property="og:author"]',
      'meta[property="article:author"]',
    ]);

    // Extract publication date
    metadata.publishDate = getMetaContent([
      'meta[property="article:published_time"]',
      'meta[property="og:published_time"]',
      'meta[name="publishdate"]',
    ]);

    // Extract description
    metadata.description = getMetaContent([
      'meta[name="description"]',
      'meta[property="og:description"]',
    ]);

    return metadata;
  }

  /**
   * Prepares content for LLM consumption
   */
  prepareForLlm(content: ExtractedContent): string {
    // Create an array of content parts for easier formatting
    const contentParts: string[] = [];

    // Add the title
    if (content.title) {
      contentParts.push(`# ${content.title}`);
    }

    // Add important metadata if available
    if (content.metadata) {
      const metadataParts: string[] = [];

      if (content.metadata.author) {
        metadataParts.push(`Author: ${content.metadata.author}`);
      }

      if (content.metadata.publishDate) {
        metadataParts.push(`Date: ${content.metadata.publishDate}`);
      }

      if (content.metadata.description) {
        metadataParts.push(`Description: ${content.metadata.description}`);
      }

      if (metadataParts.length > 0) {
        contentParts.push(metadataParts.join("\n"));
      }
    }

    // Add the main content
    contentParts.push(`## Content\n${content.textContent}`);

    // Add source URL
    contentParts.push(`Source: ${content.url}`);

    // Join all parts with double newlines for clear separation
    return contentParts.join("\n\n");
  }
}
