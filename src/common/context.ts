import * as SDK from "azure-devops-extension-sdk";
import { GitPullRequest } from "azure-devops-extension-api/Git/Git";
import { ExtensionContext } from "./types";

interface PullRequestTabConfig {
  pullRequest?: GitPullRequest;
}

export function getExtensionContext(): ExtensionContext {
  const host = SDK.getHost();
  const webContext = SDK.getWebContext();
  const user = SDK.getUser();
  const configuration = SDK.getConfiguration() as PullRequestTabConfig;

  const pullRequest = configuration?.pullRequest;
  if (!pullRequest?.pullRequestId) {
    throw new Error("Pull request context is unavailable. Open this tab from a pull request page.");
  }

  const repoId = pullRequest.repository?.id;
  if (!repoId) {
    throw new Error("Repository context is unavailable.");
  }

  const project = webContext.project?.name || webContext.project?.id;
  if (!project) {
    throw new Error("Project context is unavailable.");
  }

  const organization = host.name;
  if (!organization) {
    throw new Error("Organization context is unavailable.");
  }

  return {
    organization,
    project,
    repoId,
    pullRequestId: pullRequest.pullRequestId,
    userId: user.id,
    userDisplayName: user.displayName || user.name || user.id
  };
}
