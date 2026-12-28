import { useState } from "react";
import type { FeedReportReason } from "@courtflex/api";
import { useReportFeed } from "@courtflex/api";
import { Button, Field, Sheet, Textarea, useToast } from "@courtflex/ui";
import { reportReasons } from "./feed-rules";

export interface ReportTarget {
  type: "post" | "comment";
  id: string;
}

export function ReportSheet({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={target?.type === "comment" ? "Report this comment" : "Report this post"}
      description="CourtFlex reviews every report. The author won't know who sent it."
    >
      {target && <ReportForm target={target} onClose={onClose} />}
    </Sheet>
  );
}

function ReportForm({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const [reason, setReason] = useState<FeedReportReason | null>(null);
  const [details, setDetails] = useState("");
  const report = useReportFeed();
  const toast = useToast();

  const send = () => {
    if (!reason) return;
    report.mutate(
      { subject_type: target.type, subject_id: target.id, reason, details: details.trim() || undefined },
      {
        onSuccess: () => {
          toast({ tone: "success", message: "Thanks. CourtFlex will review it." });
          onClose();
        },
        onError: (error) => toast({ tone: "error", message: error.message }),
      },
    );
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium">What's wrong with it?</legend>
        <div className="mt-2 flex flex-col gap-2">
          {(Object.keys(reportReasons) as FeedReportReason[]).map((value) => (
            <label
              key={value}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line-faint px-3 text-sm has-checked:border-ball has-checked:bg-ball/8 has-focus-visible:outline-2 has-focus-visible:outline-ball"
            >
              <input
                type="radio"
                name="reason"
                className="size-4 accent-ball"
                checked={reason === value}
                onChange={() => setReason(value)}
              />
              {reportReasons[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Details (optional)">
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            maxLength={500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!reason} loading={report.isPending}>
          Send report
        </Button>
      </div>
    </form>
  );
}
