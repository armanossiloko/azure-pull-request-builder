import * as SDK from "azure-devops-extension-sdk";
import {
  ExtensionContext,
  GitCommit,
  GitCommitRef,
  GitPullRequest,
  PagedCommitList,
  RestError
} from "./types";

const API_VERSION = "7.1-preview.1";
const PAGE_SIZE = 100;
const COMMIT_FETCH_CONCURRENCY = 8;

function createRestError(status: number, responseText: string, message: string): RestError {
  const error = new Error(message) as RestError;
  error.status = status;
  error.responseText = responseText;
  return error;
}

async function readResponseText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function buildBaseUrl(context: ExtensionContext): string {
  return `https://dev.azure.com/${encodeURIComponent(context.organization)}/${encodeURIComponent(context.project)}`;
}

async function authorizedFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = await SDK.getAccessToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(url, {
    ...init,
    headers
  });
}

async function requestJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ data: T; response: Response }> {
  const response = await authorizedFetch(url, init);
  const responseText = await readResponseText(response);

  if (!response.ok) {
    throw createRestError(
      response.status,
      responseText,
      `Request failed with status ${response.status}`
    );
  }

  if (!responseText) {
    return { data: {} as T, response };
  }

  return { data: JSON.parse(responseText) as T, response };
}

export async function getAllPullRequestCommits(
  context: ExtensionContext
): Promise<GitCommitRef[]> {
  const baseUrl = buildBaseUrl(context);
  const commits: GitCommitRef[] = [];
  let continuationToken: string | null = null;

  do {
    const params = new URLSearchParams({
      "api-version": API_VERSION,
      $top: String(PAGE_SIZE)
    });

    if (continuationToken) {
      params.set("continuationToken", continuationToken);
    }

    const url = `${baseUrl}/_apis/git/repositories/${context.repoId}/pullRequests/${context.pullRequestId}/commits?${params.toString()}`;
    const { data, response } = await requestJson<PagedCommitList | GitCommitRef[]>(url);

    const pageCommits = Array.isArray(data) ? data : data.value || [];
    commits.push(...pageCommits);

    continuationToken = response.headers.get("x-ms-continuationtoken");
  } while (continuationToken);

  return commits;
}

export async function getCommit(
  context: ExtensionContext,
  commitId: string
): Promise<GitCommit> {
  const baseUrl = buildBaseUrl(context);
  const params = new URLSearchParams({ "api-version": API_VERSION });
  const url = `${baseUrl}/_apis/git/repositories/${context.repoId}/commits/${commitId}?${params.toString()}`;
  const { data } = await requestJson<GitCommit>(url);
  return data;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

export async function buildDescriptionFromCommits(
  context: ExtensionContext
): Promise<{ description: string; includedCount: number; excludedMergeCount: number }> {
  const prCommits = await getAllPullRequestCommits(context);
  const commitIds = prCommits
    .map((commit) => commit.commitId)
    .filter((commitId): commitId is string => Boolean(commitId));

  const commitDetails = await mapWithConcurrency(
    commitIds,
    COMMIT_FETCH_CONCURRENCY,
    (commitId) => getCommit(context, commitId)
  );

  const messages: string[] = [];
  let excludedMergeCount = 0;

  for (const commit of commitDetails) {
    const parentCount = commit.parents?.length ?? 0;
    if (parentCount > 1) {
      excludedMergeCount += 1;
      continue;
    }

    const message = (commit.comment || "").trim();
    if (message) {
      messages.push(message);
    }
  }

  return {
    description: formatCommitsAsMarkdownList(messages),
    includedCount: messages.length,
    excludedMergeCount
  };
}

function formatCommitsAsMarkdownList(messages: string[]): string {
  return messages
    .map((message) => {
      const text = message
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .join(" ");
      return `- ${text}`;
    })
    .join("\n");
}

export async function getPullRequest(
  context: ExtensionContext
): Promise<GitPullRequest> {
  const baseUrl = buildBaseUrl(context);
  const params = new URLSearchParams({ "api-version": API_VERSION });
  const url = `${baseUrl}/_apis/git/repositories/${context.repoId}/pullRequests/${context.pullRequestId}?${params.toString()}`;
  const { data } = await requestJson<GitPullRequest>(url);
  return data;
}

export function combineDescription(
  existingDescription: string | undefined,
  commitMessages: string,
  append: boolean
): string {
  if (!append) {
    return commitMessages;
  }

  const existing = (existingDescription || "").trim();
  const messages = commitMessages.trim();

  if (!existing) {
    return messages;
  }

  if (!messages) {
    return existing;
  }

  return `${existing}\n${messages}`;
}

export async function updatePullRequestDescription(
  context: ExtensionContext,
  description: string
): Promise<void> {
  const baseUrl = buildBaseUrl(context);
  const params = new URLSearchParams({ "api-version": API_VERSION });
  const url = `${baseUrl}/_apis/git/repositories/${context.repoId}/pullRequests/${context.pullRequestId}?${params.toString()}`;

  await requestJson(url, {
    method: "PATCH",
    body: JSON.stringify({ description })
  });
}

export function formatRestError(error: unknown): string {
  if (error && typeof error === "object" && "status" in error && "responseText" in error) {
    const restError = error as RestError;
    const responseText = restError.responseText?.trim();
    return responseText
      ? `HTTP ${restError.status}: ${responseText}`
      : `HTTP ${restError.status}: ${restError.message}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unknown error occurred.";
}
