export function jobPresentation(status: string, available: boolean, queuePosition?: number | null) {
  if (["queued", "probing", "downloading"].includes(status) && !available) {
    return {
      label: "Paused",
      detail: "Processing is paused. Your link is saved and will resume when the service returns.",
      moving: false,
    };
  }
  if (status === "queued") {
    return {
      label: queuePosition ? `In queue · #${queuePosition}` : "In queue",
      detail: queuePosition === 1 ? "You're next. Preparation starts soon." : "Earlier requests go first. You can leave this page open.",
      moving: false,
    };
  }
  if (status === "probing") {
    return { label: "Checking link", detail: "Looking up public files for this link…", moving: true };
  }
  if (status === "downloading") {
    return { label: "Preparing file", detail: "Saving a temporary copy you can download…", moving: true };
  }
  if (status === "waiting_choice") {
    return { label: "Choose a file", detail: "Pick the file you want, then prepare the download.", moving: false };
  }
  if (status === "ready") {
    return { label: "Ready", detail: "Preview, share, or download. Cloud files expire after six hours.", moving: false };
  }
  if (status === "cancelled") {
    return { label: "Cancelled", detail: "You can retry this link or start another.", moving: false };
  }
  return {
    label: status === "expired" ? "Expired" : "Couldn’t finish",
    detail: status === "expired" ? "Recheck the link to prepare a new file." : "",
    moving: false,
  };
}
