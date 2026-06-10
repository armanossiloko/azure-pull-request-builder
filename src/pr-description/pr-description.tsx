import "azure-devops-ui/Core/override.css";
import "azure-devops-ui/Core/_platformCommon.scss";
import * as React from "react";
import * as ReactDOM from "react-dom";
import * as SDK from "azure-devops-extension-sdk";
import { Button } from "azure-devops-ui/Button";
import { Card } from "azure-devops-ui/Card";
import { Checkbox } from "azure-devops-ui/Checkbox";
import { Icon } from "azure-devops-ui/Icon";
import { MessageCard, MessageCardSeverity } from "azure-devops-ui/MessageCard";
import { Spinner, SpinnerSize } from "azure-devops-ui/Spinner";
import { getExtensionContext } from "../common/context";
import {
  buildDescriptionFromCommits,
  combineDescription,
  formatRestError,
  getPullRequest,
  updatePullRequestDescription
} from "../common/git-rest";
import "./pr-description.scss";

type StatusKind = "idle" | "loading" | "success" | "error";

interface ComponentState {
  kind: StatusKind;
  message: string;
  appendToExisting: boolean;
}

const initialState: ComponentState = {
  kind: "idle",
  message: "",
  appendToExisting: false
};

const PIPELINE_STEPS = [
  { iconName: "BranchMerge", label: "Fetch commits" },
  { iconName: "Filter",      label: "Filter merges" },
  { iconName: "Edit",        label: "Update PR" }
];

class PrDescriptionBuilder extends React.Component<{}, ComponentState> {
  constructor(props: {}) {
    super(props);
    this.state = initialState;
  }

  private handleAppendChange = (
    _event: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
    checked: boolean
  ): void => {
    this.setState({ appendToExisting: checked });
  };

  private handleBuildDescription = async (): Promise<void> => {
    this.setState({ kind: "loading", message: "Building description…" });

    try {
      const context = getExtensionContext();
      const { appendToExisting } = this.state;
      const { description: commitMessages, includedCount, excludedMergeCount } =
        await buildDescriptionFromCommits(context);

      const pullRequest = appendToExisting
        ? await getPullRequest(context)
        : undefined;

      const description = combineDescription(
        pullRequest?.description,
        commitMessages,
        appendToExisting
      );

      await updatePullRequestDescription(context, description);

      const mergeNote =
        excludedMergeCount > 0
          ? ` ${excludedMergeCount} merge commit${excludedMergeCount === 1 ? " was" : "s were"} excluded.`
          : "";

      const action = appendToExisting ? "appended to" : "replaced";

      this.setState({
        kind: "success",
        message: `${includedCount} commit message${includedCount === 1 ? " was" : "s were"} ${action} the pull request description.${mergeNote}`
      });
    } catch (error) {
      this.setState({
        kind: "error",
        message: formatRestError(error)
      });
    }
  };

  private renderStatus(): React.ReactNode {
    const { kind, message } = this.state;

    if (kind === "idle") return null;

    if (kind === "loading") {
      return (
        <div className="prdb__status prdb__status--loading">
          <Spinner size={SpinnerSize.medium} label={message} ariaLabel={message} />
        </div>
      );
    }

    const severity = kind === "error" ? MessageCardSeverity.Error : MessageCardSeverity.Info;

    return (
      <div className="prdb__status prdb__status--result">
        <MessageCard severity={severity}>
          {kind === "success" ? <strong>Done. </strong> : null}{message}
        </MessageCard>
      </div>
    );
  }

  render(): React.ReactNode {
    const { kind, appendToExisting } = this.state;
    const isLoading = kind === "loading";
    const hasStatus = kind !== "idle";

    return (
      <div className="prdb">
        <Card className="prdb__card" contentProps={{ contentPadding: false }}>
          <div className="prdb__inner">

            {/* ── Header ── */}
            <div className="prdb__header">
              <div className="prdb__header-icon" aria-hidden="true">
                <Icon iconName="TextDocument" />
              </div>
              <div className="prdb__header-text">
                <div className="prdb__title">PR Builder</div>
                <div className="prdb__subtitle">
                  Build your pull request description from commit messages
                </div>
              </div>
            </div>

            <div className="prdb__sep" />

            {/* ── Pipeline ── */}
            <div className="prdb__section">
              <div className="prdb__section-label">How it works</div>
              <div className="prdb__pipeline">
                {PIPELINE_STEPS.map((step, i) => (
                  <React.Fragment key={step.iconName}>
                    <div className="prdb__step">
                      <span className="prdb__step-icon">
                        <Icon iconName={step.iconName} />
                      </span>
                      <span className="prdb__step-label">{step.label}</span>
                    </div>
                    {i < PIPELINE_STEPS.length - 1 && (
                      <div className="prdb__step-arrow" aria-hidden="true">›</div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="prdb__sep" />

            {/* ── Options ── */}
            <div className="prdb__section">
              <Checkbox
                checked={appendToExisting}
                label="Append to existing description"
                onChange={this.handleAppendChange}
                disabled={isLoading}
              />
              <div
                className={`prdb__mode-badge prdb__mode-badge--${appendToExisting ? "append" : "replace"}`}
                aria-live="polite"
              >
                <Icon iconName={appendToExisting ? "Add" : "Refresh"} />
                <span>
                  {appendToExisting
                    ? "Will append to the existing description"
                    : "Will replace the entire description"}
                </span>
              </div>
            </div>

            <div className="prdb__sep" />

            {/* ── Action ── */}
            <div className="prdb__section prdb__section--action">
              <Button
                primary={true}
                text="Build Description from Commits"
                iconProps={{ iconName: "Rocket" }}
                onClick={this.handleBuildDescription}
                disabled={isLoading}
              />
            </div>

            {/* ── Status ── */}
            {hasStatus && (
              <>
                <div className="prdb__sep" />
                {this.renderStatus()}
              </>
            )}

          </div>
        </Card>
      </div>
    );
  }
}

SDK.init({ loaded: false, applyTheme: true });

SDK.ready().then(() => {
  ReactDOM.render(<PrDescriptionBuilder />, document.getElementById("root"));
  SDK.notifyLoadSucceeded();
});
