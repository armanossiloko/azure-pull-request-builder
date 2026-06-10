export interface ExtensionContext {
  organization: string;
  project: string;
  repoId: string;
  pullRequestId: number;
  userId: string;
  userDisplayName: string;
}

export interface GitCommitRef {
  commitId: string;
  comment?: string;
}

export interface GitCommit {
  commitId: string;
  comment?: string;
  parents?: string[];
}

export interface PagedCommitList {
  count?: number;
  value: GitCommitRef[];
}

export interface GitPullRequest {
  pullRequestId: number;
  description?: string;
}

export interface RestError extends Error {
  status: number;
  responseText: string;
}
